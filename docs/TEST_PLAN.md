# Test Plan: QuickCart Mini Checkout

## 1. Scope

**In scope**
- **Cart:** add an item (ADD), the − / + stepper, typed quantity in the bill, Remove link, and
  the line totals and order total.
- **Validation:** required Full name and empty-cart checks, the error messages, and keeping what
  the customer entered.
- **Placing an order:** the ~800 ms "Processing…" state, the confirmation (reference, name,
  amount), focus moving to the confirmation, and protection against duplicate orders.
- **Browsers:** Chromium and WebKit on desktop, and Pixel 7 emulation (mobile Chromium) for a
  375px layout.

**Out of scope**
- Real payments, a backend, saving data, accounts, tax, delivery fees and discounts. None of
  these exist in this app.
- Firefox, because Windows blocked it on the test machine (see README, Known limitations).
- Real phones, and a full accessibility audit. Accessible names and focus are checked only
  where the tests use them.

**Approach:** automated Playwright tests for the most important customer journeys, plus
manual exploratory testing of an empty cart and a rapid double-click, as the brief asks.

## 2. Risks, ranked

| # | Risk | Why it matters | Likelihood | Impact | Covered by |
|---|---|---|---|---|---|
| 1 | **Wrong totals** (line or order total, rounding) | Customer is charged the wrong amount; trust and legal risk | Medium (float maths, quantity changes from several controls) | High | TC-01, TC-03, TC-07, TC-08 |
| 2 | **Duplicate orders** (double-click, re-submit while processing) | Double charge, double shipment, refunds | High (impatient users, slow networks) | High | TC-05, MT double-click |
| 3 | **Lost input** after a validation error | Customer re-types or gives up | Medium | Medium–High | TC-02, TC-04 |
| 4 | **Unclear validation** (no message, wrong message, focus not moved) | Customer doesn't know why checkout failed | Medium | Medium | TC-02, TC-04, MT empty cart |
| 5 | **Quantity edge cases** (0, negative, >99, decimals, − at 1) | Odd cart state or wrong totals | Medium | Medium | TC-07, TC-08, usability notes |
| 6 | **Mobile layout** (horizontal scroll, controls off-screen) | Most quick-commerce traffic is mobile | Medium | Medium | TC-09, mobile project |

## 3. Automated test cases

File: `tests/checkout.spec.js`.

**Setup for every test (`beforeEach`):**
- Each test gets a new browser context.
- The page clock is installed and paused.
- The page is loaded, then the clean state is checked: `__ordersPlaced` is 0, the cart is
  empty, the total is `$0.00`, the confirmation is hidden, and both ADD buttons are visible.

| ID | Title | What it asserts |
|---|---|---|
| TC-01 | Successful checkout shows a confirmation with a reference | After ADD, the stepper shows 1 and the total is `$12.50`. On Place Order, the button shows `Processing…`, is disabled, and the confirmation is still hidden. After 800 ms: the confirmation is visible, focus is on the "Order confirmed" heading, the name is `Asha Rao`, the reference matches `ORD-[0-9A-F]{8}`, the amount is `$12.50`, the button is back to "Place Order" but disabled, and `__ordersPlaced === 1`. Saves screenshots 01 and 04. |
| TC-02 | Blank required name blocks checkout and keeps the cart | With a whitespace-only name: the message is "Please enter your full name.", the field has `aria-invalid="true"` and is focused. No confirmation appears even after the delay, and `__ordersPlaced === 0`. The cart is kept: bill quantity 2, stepper 2, total `$15.98`. Saves screenshot 03. |
| TC-03 | Typing a quantity updates the line total and exact order total | Mug + Notebook gives `$20.49`. Typing 3 for the mug gives mug line `$37.50`, notebook line `$7.99`, order total `$45.49`, and the stepper shows 3. |
| TC-04 | Empty cart blocks checkout and keeps the typed name | The message contains "Your cart is empty". No confirmation, `__ordersPlaced === 0`, and the name still reads `Asha Rao`. Saves screenshot 02. |
| TC-05 | Double-clicking Place Order produces a single order | A double-click shows `Processing…` and disables the button. A programmatic `requestSubmit()` during processing (which skips the disabled button) still leaves `__ordersPlaced === 1` after the delay. Another `requestSubmit()` after the confirmation leaves it at 1 and the reference unchanged. |
| TC-06 | Remove in the bill empties the cart and the card returns to ADD | After Remove: empty-cart text is shown, the total is `$0.00`, ADD is visible and the stepper is hidden. |
| TC-07 | + and − buttons update line and order totals exactly | Mug ×3 gives line and total `$37.50`. Adding Notebook ×2 gives notebook line `$15.98` and total `$53.48`. Mug − gives mug line `$25.00` and total `$40.98`. Pressing Notebook − twice removes its bill row, brings back its ADD button, and leaves total `$25.00`. |
| TC-08 | + stops at 99 and shows "Max 99 per item" | Typing 98 means the message is hidden. Pressing + gives 99, the message "Max 99 per item" appears, + is disabled, and the total is `$1237.50`. Pressing − gives 98 and hides the message. |
| TC-09 | Layout fits a 375px phone without horizontal scroll | Mobile project only, at a 375×812 viewport with both items and a name: `scrollWidth − clientWidth ≤ 0`. Saves screenshot 05. |

Tests check what the customer sees. The one internal value used is `window.__ordersPlaced`,
which proves "exactly one order" in a way the screen alone cannot. There are no fixed waits:
time is moved forward explicitly with `page.clock.runFor()`.

## 4. Traceability

| Brief requirement | Test IDs |
|---|---|
| Two products with fixed prices; add and remove items | TC-01, TC-06, TC-07 |
| Change quantities; line totals and order total update | TC-03, TC-07, TC-08 |
| One required field (name) | TC-02 |
| Confirmation with a reference on success | TC-01 |
| Block checkout when the cart is empty | TC-04, MT empty cart |
| Block checkout when the required field is blank | TC-02 |
| Clear validation message; keep entered data | TC-02, TC-04 |
| Clicking Place Order twice must not produce two confirmations | TC-05, MT double-click |
| Automated check: successful checkout → confirmation | TC-01 |
| Automated check: missing field blocks checkout | TC-02 |
| Automated check: quantity change → exact total | TC-03 (also TC-07) |
| Each check starts from a clean state | `beforeEach` in every test |
| Assert on what the customer sees, not fixed waits | All tests (paused fake clock, web-first `expect`) |
| Manually test empty cart and rapid double-click | Section 7 |

## 5. Test validity check

To show TC-05 can actually fail, I removed the `if (state.orderPlaced) return;` guard from
`app.js` and ran TC-05:

```
Expected: 1
Received: 2
  1 failed
```

I then put the original `app.js` back and the full suite passed again. This shows TC-05
catches a real duplicate-order bug and is not passing by accident.

## 6. Flakiness found and fixed

1. **The fake clock wasn't paused.** `page.clock.install()` on its own lets time keep
   running. On the slower WebKit engine the 800 ms delay sometimes finished before the test
   checked for `Processing…`, so TC-01 and TC-05 failed on and off. The test saw
   "Place Order" instead of "Processing…", or the confirmation was already visible.
   - **Fix:** call `page.clock.pauseAt(...)` in `beforeEach`, so time only moves when a test
     calls `runFor()`.
   - **Result:** chromium, webkit and mobile run 3 times each (`--repeat-each=3`) gave
     75 passed and 0 failed.
2. **WebKit timeouts at 6 workers.** In the full run with 6 parallel workers, WebKit TC-07
   and TC-08 sometimes timed out waiting for the stepper buttons to be stable or updated.
   Each WebKit test took 20 s or more in that run.
   - Run on their own (6 workers, 4 repeats) they passed 8 out of 8 times.
   - **Fix:** `workers: 3` in `playwright.config.js`. The final run passed 25 out of 25.
   - **Cause:** likely CPU load from many WebKit instances on a laptop. **Not proven.**

## 7. Manual test results

[PASTE MY MT RESULTS]

## 8. Defects

[PASTE MT-04 RESULT, or "No defects found" + what was tried]

## 9. Usability notes (not defects)

Observed in Chromium by typing into the bill's quantity box and pressing Tab:

| Input | Result | Note |
|---|---|---|
| `150` | Clamped to **99**; total `$1237.50`. "Max 99 per item" appears on the **product card** but there is no message next to the bill box that was edited. | The customer may not notice their 150 became 99. Suggest an inline message by the bill box. |
| `2.5` | **Silently reverts** to the previous whole number (2); total unchanged; no message. | The customer gets no feedback that decimals aren't allowed. Suggest "Whole numbers only". |
