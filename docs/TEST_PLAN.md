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
- Real phones. Mobile is covered by Pixel 7 emulation only.

**Approach:** automated Playwright tests for the most important customer journeys, plus
manual exploratory testing of an empty cart and a rapid double-click, as the brief asks.

## 2. Risks, ranked

| # | Risk | Why it matters | Likelihood | Impact | Covered by |
|---|---|---|---|---|---|
| 1 | **Wrong totals** (line or order total, rounding) | Customer is charged the wrong amount; trust and legal risk | Medium (float maths, quantity changes from several controls) | High | TC-01, TC-03, TC-07, TC-08 |
| 2 | **Duplicate orders** (double-click, re-submit while processing) | Double charge, double shipment, refunds | High (impatient users, slow networks) | High | TC-05, MT-02 |
| 3 | **Lost input** after a validation error | Customer re-types or gives up | Medium | Medium–High | TC-02, TC-04, MT-04 |
| 4 | **Unclear validation** (no message, wrong message, focus not moved) | Customer doesn't know why checkout failed | Medium | Medium | TC-02, TC-04, MT-01, MT-03 |
| 5 | **Quantity edge cases** (0, negative, >99, decimals, − at 1) | Odd cart state or wrong totals | Medium | Medium | TC-07, TC-08, MT-05 |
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
| TC-10 | Editing a quantity then clicking Remove removes the item in one click | Automates MT-04. Add Mug and Notebook, type 3 in the Mug bill box (no Tab), then click "Remove Dotted Notebook" **once**. The Notebook row is gone, the Notebook card shows ADD, the Mug quantity is 3, and the Mug line and order total are both `$37.50`. Found DEF-01. |

Tests check what the customer sees. The one internal value used is `window.__ordersPlaced`,
which proves "exactly one order" in a way the screen alone cannot. There are no fixed waits:
time is moved forward explicitly with `page.clock.runFor()`.

## 4. Traceability

| Brief requirement | Test IDs |
|---|---|
| Two products with fixed prices; add and remove items | TC-01, TC-06, TC-07, TC-10 |
| Change quantities; line totals and order total update | TC-03, TC-07, TC-08 |
| One required field (name) | TC-02 |
| Confirmation with a reference on success | TC-01 |
| Block checkout when the cart is empty | TC-04, MT-01 |
| Block checkout when the required field is blank | TC-02 |
| Clear validation message; keep entered data | TC-02, TC-04 |
| Clicking Place Order twice must not produce two confirmations | TC-05, MT-02 |
| Automated check: successful checkout → confirmation | TC-01 |
| Automated check: missing field blocks checkout | TC-02 |
| Automated check: quantity change → exact total | TC-03 (also TC-07) |
| Each check starts from a clean state | `beforeEach` in every test |
| Assert on what the customer sees, not fixed waits | All tests (paused fake clock, web-first `expect`) |
| Manually test empty cart and rapid double-click | MT-01, MT-02 (section 7) |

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
   - **Fix:** `workers: 3` in `playwright.config.js`. The next full run, before TC-10 was
     added, had 25 passed and 2 skipped. The current final run has 28 passed, 2 skipped and
     0 failed ([test-run-output.txt](test-run-output.txt)).
   - **Cause:** likely CPU load from many WebKit instances on a laptop. **Not proven.**

## 7. Manual test results

Run by hand in Chrome on 29 Nov 2026, against `index.html` served locally. Screenshots are in
`docs/evidence/manual/`.

> **UI version in the screenshots:** MT-01 to MT-05 were run and captured **before** the
> style-only polish (`63d1503`), so their screenshots show the earlier UI with a yellow header.
> The polish changed only CSS and static text; behaviour was unchanged, and all automated tests
> were re-run after it. The MT-04 **after-fix** re-test was run on the final UI, after `153eada`.

| ID | Scenario | Steps | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| MT-01 | Empty cart | Leave the cart empty, type a name, click Place Order | Checkout blocked, clear message, name kept, no order | Empty-cart error shown, name kept, no order placed | **PASS** | MT-01.png |
| MT-02 | Rapid double-click | Add items, type a name, double-click Place Order | Exactly one confirmation; button locked | One confirmation (`ORD-2E292C55`, Ceramic Mug ×2, `$25.00`), button disabled, `window.__ordersPlaced` = 1 | **PASS** | MT-02.png |
| MT-03 | Spaces-only name | Add an item, type only spaces in Full name, click Place Order | Treated as blank; clear message | "Please enter your full name." shown, field has a red border, no order | **PASS** | MT-03.png |
| MT-04 | Edit qty, then Remove another item | Change Mug quantity in the bill **without** pressing Tab, then click Remove on Notebook | Notebook removed in **one** click | **First run:** removed in 1 click (PASS). The quantity edit was most likely committed before the click, for example by Tab or a click elsewhere. **Re-check** after TC-10 failed (Mug qty 3, then Remove on Notebook straight away): Notebook was **not** removed on the first click and needed a second click. **After fix** (`153eada`, final UI): same steps, and the Notebook was removed on the **first** click. | **FAIL** on re-check → DEF-01; **PASS** after fix | Before: [DEF-01-before.png](evidence/DEF-01-before.png) (automated); after: [MT-04.png](evidence/manual/MT-04.png) |
| MT-05 | Quantity edge cases (bill box) | Type 150, 2.5, 0 and -1 in turn | No invalid quantity accepted; totals stay correct | 150 → 99, total `$791.01` (99 × $7.99); "Max 99 per item" shown on the product card, not near the bill box. 2.5 → reverted to 1 (the previous quantity), no message. 0 → item removed, card back to ADD. -1 → item removed, card back to ADD. | **PASS** with usability notes (section 9) | MT-05-150.png, MT-05-150-typed.png, MT-05-2.5.png, MT-05-2.5-typed.png, MT-05-0.png, MT-05-0-typed.png |
| MT-06 | Reload after confirmation | Place an order, then press F5 | Fresh page; the order is not shown or placed again | Page reloaded to an empty cart, `$0.00`, no confirmation, name cleared; no order shown again | **PASS** | — |

## 8. Defects

**Summary: 1 defect found by automation, confirmed manually, fixed and regression-tested.**

### DEF-01: Remove needs a second click right after editing another item's quantity

| Field | Detail |
|---|---|
| **Status** | **Fixed in `153eada`, verified by TC-10** and by a manual MT-04 re-test after the fix (Notebook removed on the first click) |
| **Severity** | Low |
| **Found by** | TC-10 (automated): failed 9 of 9 runs, 3 each on Chromium, WebKit and Pixel 7. Confirmed manually by re-running MT-04 in Chrome. |
| **Build** | `app.js` as of commit `da36106` |

**Timeline** (29 Nov 2026, IST). Times come from `git log` commit times, the headers inside the
evidence files, and file save times. Where no exact time was recorded, the table says so.

| Time | Event | Source | Evidence |
|---|---|---|---|
| before 01:04:40 | First manual MT-04 run: **passed** (removed in 1 click) | Recorded in commit `77efa20` at 01:04:40; the test time itself was not logged | Manual, no screenshot |
| between 01:41:38 and 01:52 | Manual re-check of MT-04 **reproduced** the bug: a second click was needed | After commit `59dbee4` (01:41:38), before the failing run was captured; exact time not logged | Manual, no screenshot |
| 01:52 | Failing TC-10 run captured: **9 of 9 failed** | Header of `DEF-01-before.txt`; files saved 01:53:13 | Automated |
| 01:53:20 | TC-10 committed while failing, with `DEF-01-before.txt` and `.png` | Commit `da36106` | Automated |
| 01:53:49 | DEF-01 reported as Open | Commit `1e87363` | — |
| 01:54 | After the fix: TC-10 **15 of 15 passed**; full suite 28 passed, 2 skipped | Header of `DEF-01-after.txt`; file saved 01:55:05 | Automated |
| 01:55:13 | Fix committed, with `DEF-01-after.txt` | Commit `153eada` | Automated |
| 02:08 (taskbar clock in original capture; file saved 02:09:01) | Manual MT-04 re-test after the fix: Notebook removed on the **first** click, total `$37.50` | `MT-04.png` (browser tab bar and taskbar cropped out) | Manual, [MT-04.png](evidence/manual/MT-04.png) |

**Evidence types:** the **before** evidence is **automated** only (TC-10 output and its failure
screenshot); the manual re-check that reproduced the bug has no screenshot. The **after**
evidence is **automated + manual** (`DEF-01-after.txt` and `MT-04.png`).

**Steps to reproduce**
1. Open the page with an empty cart.
2. Click **ADD** on Ceramic Mug, then **ADD** on Dotted Notebook.
3. In **Bill details**, click the Ceramic Mug quantity box and change it to `3`. Do not press
   Tab or click anywhere else.
4. Click **Remove** on the Dotted Notebook row once.

**Expected:** the Notebook is removed by that one click. The bill shows only Ceramic Mug ×3,
and the order total is `$37.50`.

**Actual:**
- The first click only commits the Mug quantity: Mug becomes 3 and the total becomes `$45.49`.
- The Notebook row stays in the bill. A **second** click on Remove is needed to remove it.
- Reproduced the same way in every run on all three browser setups.

**Root cause:** `render()` empties the bill (`cart-body.innerHTML = ''`) and rebuilds every
row whenever the cart changes. When Remove is pressed, the quantity box loses focus first and
fires its `change` event. That re-renders the bill, so the Remove button under the pointer is
replaced by a new element mid-click. The browser therefore doesn't deliver the `click` to a
Remove handler, and the first click is lost.

**Impact:** low. No wrong total and no wrong order. The customer has to click twice and may
think Remove is broken. It only happens right after editing a quantity in the bill without
leaving the box first.

**Evidence**
- [DEF-01-before.txt](evidence/DEF-01-before.txt): the failing TC-10 run, 9 failed.
- [DEF-01-before.png](evidence/DEF-01-before.png): the page after one click, with Notebook
  still in the bill, Mug qty 3, total `$45.49`.
- [DEF-01-after.txt](evidence/DEF-01-after.txt): after the fix, TC-10 passed 15 of 15
  (`--repeat-each=5` on Chromium, WebKit and Pixel 7), and the full suite had 28 passed,
  2 skipped, 0 failed.
- [MT-04.png](evidence/manual/MT-04.png): the manual MT-04 re-test after the fix, in Chrome on
  the final UI. The Notebook was removed on the first click, leaving Ceramic Mug ×3 and a total
  of `$37.50`.

**Fix (`153eada`):** `render()` now creates each bill row once and updates its quantity, line
total and disabled state in place. A row is removed only when its item leaves the cart. The
Remove button under the pointer is therefore no longer replaced mid-click. Test ids,
accessible names and behaviour are unchanged, and the other nine tests still pass.

**What else was tried:** MT-01 to MT-06 by hand and TC-01 to TC-10 automated. MT-05 found
usability issues but no wrong totals or wrong cart state. These are in section 9 as
suggestions, not defects.

## 9. Usability notes (not defects)

Observed in Chrome (MT-05) by typing into the bill's quantity box:

| Input | Result | Note |
|---|---|---|
| `150` | Clamped to **99**; the total is correct (for example `$791.01` for 99 Notebooks). "Max 99 per item" appears on the **product card**, but there is no message next to the bill box that was edited. | The customer may not notice their 150 became 99. Suggest an inline message by the bill box. |
| `2.5` | **Silently reverts to the previous quantity.** It is not rounded: with a previous quantity of 1 it went back to 1. The total is unchanged and no message is shown. | The customer gets no feedback that decimals aren't allowed. Suggest "Whole numbers only". |
| `0` / `-1` | The item is removed from the cart straight away and its card goes back to ADD. | This matches − at 1, but there is no confirmation or undo. Acceptable for this scope; worth noting for a real store. |
