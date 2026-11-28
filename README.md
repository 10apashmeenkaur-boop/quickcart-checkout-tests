[![Playwright tests](https://github.com/10apashmeenkaur-boop/quickcart-checkout-tests/actions/workflows/tests.yml/badge.svg)](https://github.com/10apashmeenkaur-boop/quickcart-checkout-tests/actions/workflows/tests.yml)

**Live demo:** https://quickcart-checkout-tests.vercel.app · **Repo:** https://github.com/10apashmeenkaur-boop/quickcart-checkout-tests

QuickCart is a frontend-only checkout built to demonstrate SDET skills: risk-based test planning, reliable Playwright automation, manual exploratory testing and evidence-driven results.

# QuickCart Mini Checkout — Browser Test Suite

A single-page checkout for a fictional store, **QuickCart**, plus an automated Playwright
browser test suite and a written test plan.

**10 test scenarios → 28 passing runs across Chromium, WebKit and Pixel 7 (mobile emulation);
TC-09 is mobile-only, so 2 skipped.**

**Defects: 1 defect found by automation, confirmed manually, fixed and regression-tested
(DEF-01, see [docs/TEST_PLAN.md §8](docs/TEST_PLAN.md)).**

## Requirement coverage

Brief wording is quoted exactly. TC = automated Playwright test, MT = manual test
(see [docs/TEST_PLAN.md](docs/TEST_PLAN.md)).

| Brief requirement | Tests | Evidence |
|---|---|---|
| "Let a customer add or remove items" | TC-01, TC-06, TC-07, TC-10, MT-04 | [01-initial-page.png](docs/evidence/01-initial-page.png), [test-run-output.txt](docs/test-run-output.txt) |
| "change quantities, and see the line totals and order total update" | TC-03, TC-07, TC-08, MT-05 | [05-mobile-375px.png](docs/evidence/05-mobile-375px.png), [test-run-output.txt](docs/test-run-output.txt) |
| "Add one required field, such as a name" | TC-02, MT-03 | [03-name-error.png](docs/evidence/03-name-error.png) |
| "show an order confirmation with a reference on success" | TC-01 | [04-confirmation.png](docs/evidence/04-confirmation.png) |
| "Block checkout when the cart is empty" | TC-04, MT-01 | [02-empty-cart-error.png](docs/evidence/02-empty-cart-error.png) |
| "or the required field is blank" | TC-02, MT-03 | [03-name-error.png](docs/evidence/03-name-error.png) |
| "Show a clear validation message and preserve what the customer entered" | TC-02, TC-04 | [02-empty-cart-error.png](docs/evidence/02-empty-cart-error.png), [03-name-error.png](docs/evidence/03-name-error.png) |
| "clicking Place Order twice must not produce two confirmations" | TC-05, MT-02 | [test-run-output.txt](docs/test-run-output.txt), [TEST_PLAN.md §5](docs/TEST_PLAN.md) |
| "Verify a successful checkout produces a confirmation" | TC-01 | [04-confirmation.png](docs/evidence/04-confirmation.png) |
| "a missing field blocks checkout" | TC-02 | [03-name-error.png](docs/evidence/03-name-error.png) |
| "a quantity change updates the exact total" | TC-03 | [test-run-output.txt](docs/test-run-output.txt) |
| "Start each check from a clean state" | `beforeEach` in every test | [tests/checkout.spec.js](tests/checkout.spec.js) |
| "Prefer assertions on what the customer sees over fixed waits or clicks without checks" | TC-01 … TC-10 | [tests/checkout.spec.js](tests/checkout.spec.js) |
| "Manually test an empty cart and a rapid double-click. Record what happened." | MT-01, MT-02 | [MT-01.png](docs/evidence/manual/MT-01.png), [MT-02.png](docs/evidence/manual/MT-02.png) |
| "If you find a defect, include steps, expected vs. actual results, and evidence" | DEF-01 (found by TC-10, confirmed by MT-04) | [TEST_PLAN.md §8](docs/TEST_PLAN.md), [DEF-01-before.txt](docs/evidence/DEF-01-before.txt), [DEF-01-before.png](docs/evidence/DEF-01-before.png), [DEF-01-after.txt](docs/evidence/DEF-01-after.txt) |

## Testing approach

- **Risk-based priorities:** tests follow a ranked risk table: wrong totals, duplicate orders,
  lost input, unclear validation, quantity edge cases, then mobile layout.
- **Customer-visible assertions:** tests check text, totals, focus, disabled state and messages.
  The only internal value read is the `window.__ordersPlaced` order counter.
- **Clean state per test:** each test gets a new browser context and first checks the empty
  starting state.
- **No fixed waits:** the page clock is faked and paused, and the 800 ms processing delay is
  moved forward explicitly.
- **Mutation check on TC-05:** with the double-order guard removed, TC-05 failed
  (`Expected: 1, Received: 2`). With the guard restored, it passed.
- **Two flakiness causes found and fixed:**
  - The fake clock was not paused, so TC-01 and TC-05 failed intermittently on WebKit.
  - WebKit TC-07 and TC-08 timed out at 6 parallel workers, fixed with 3 workers.
- **Manual exploratory tests:** MT-01 to MT-06 cover an empty cart, a double-click, a blank
  name, editing a quantity then removing an item, quantity edge cases, and reloading after
  confirmation.
- **Defect lifecycle (DEF-01):** TC-10 failed 9 of 9 runs and was committed while still
  failing. A manual re-check confirmed it. DEF-01 was reported with root cause, fixed in
  `153eada`, and verified: TC-10 passed 15 of 15 and the full suite passed.

## What it does

- Plain HTML/CSS/JavaScript: no framework, backend, database or payments.
- Two synthetic products with fixed prices: Ceramic Mug $12.50 and Dotted Notebook $7.99.
- A customer can add items (ADD → − qty + stepper), change quantities, remove items, and see
  the line totals and order total update. Prices are held in integer cents so totals are exact.
- **Full name** is required. A successful order shows a confirmation with a reference such as
  `ORD-AEA083F4`.
- Checkout is blocked on an empty cart or a blank name, with a clear message, and what the
  customer entered is kept.
- **Double orders:** after a ~800 ms simulated "Processing…" step, double-clicking or
  re-submitting cannot create a second order. The guard flag is set before the delay.

## Project layout

```
index.html              checkout page
app.js                  cart, totals, validation, order guard
style.css               QuickCart styling (works at 375px)
playwright.config.js    browser projects, local web server
tests/checkout.spec.js  automated tests TC-01 … TC-10
docs/TEST_PLAN.md       risks, test cases, traceability, manual results, defects
docs/EVIDENCE.md        index of every evidence file
docs/test-run-output.txt raw output of the run reported below
docs/evidence/          screenshots saved by the tests, DEF-01 before/after
docs/evidence/manual/   screenshots from the manual tests
```

## Requirements

- Node.js 22 (run here with v22.23.1) and npm
- Playwright 1.65.1, installed by `npm install`

## Run it

```powershell
npm install
```
```powershell
npx playwright install
```
```powershell
npm test
```
```powershell
npm run report
```

- `npx playwright install` downloads the test browsers. To get only the ones used here:
  `npx playwright install chromium webkit`.
- `npm test` starts a local server at `http://127.0.0.1:4173`, runs every test on **Chromium,
  WebKit and Pixel 7 (mobile Chromium)**, and saves screenshots to `docs/evidence/`.
- `npm run report` opens the HTML report, with traces for any failure.

Useful variations:

```powershell
npx playwright test --project=chromium
```
```powershell
npx playwright test -g "TC-05" --headed
```

## Open the page by hand

Double-click `index.html`, or serve the folder and open `http://127.0.0.1:4173`:

```powershell
npx http-server . -p 4173
```

## How the browser tests work

- **Clean state:** every test runs in a new browser context. `beforeEach` loads the page and
  checks the starting state: empty cart, `$0.00` total, no confirmation, 0 orders placed.
- **What is asserted:** tests check what the customer sees (text, totals, focus,
  enabled/disabled state, error messages). The one exception is the `window.__ordersPlaced`
  counter, which proves that exactly one order was created.
- **No fixed waits:** the page clock is faked and paused, and the 800 ms processing delay is
  moved forward with `page.clock.runFor()`. That makes the "Processing…" state testable in a
  repeatable way.
- **Screenshots:** the evidence screenshots are saved from the Chromium project, and the 375px
  one from the mobile project.

## Results (actual run)

Command `npm test`, run on 2026-11-29 01:54 IST after the DEF-01 fix (`153eada`), on
Windows 11 with Node v22.23.1 and Playwright 1.65.1. Raw output is in [docs/test-run-output.txt](docs/test-run-output.txt).

| Test | Chromium | WebKit | Mobile (Pixel 7) |
|---|---|---|---|
| TC-01 Successful checkout → confirmation + reference | ✅ | ✅ | ✅ |
| TC-02 Blank name blocks checkout, cart kept | ✅ | ✅ | ✅ |
| TC-03 Typed quantity → exact line and order total | ✅ | ✅ | ✅ |
| TC-04 Empty cart blocks checkout, name kept | ✅ | ✅ | ✅ |
| TC-05 Double-click / re-submit → one order | ✅ | ✅ | ✅ |
| TC-06 Remove empties cart, card back to ADD | ✅ | ✅ | ✅ |
| TC-07 + / − give exact line and order totals | ✅ | ✅ | ✅ |
| TC-08 + stops at 99, "Max 99 per item" | ✅ | ✅ | ✅ |
| TC-09 No horizontal scroll at 375px | skipped (mobile only) | skipped (mobile only) | ✅ |
| TC-10 Edit qty, then Remove works in one click (DEF-01) | ✅ | ✅ | ✅ |

**Total: 30 tests: 28 passed, 2 skipped (by design), 0 failed. Time 21.4 s with 3 workers.**
TC-10 was also run with `--repeat-each=5` and passed 15 of 15
([DEF-01-after.txt](docs/evidence/DEF-01-after.txt)).

Evidence screenshots (written by the tests):

| File | Shows |
|---|---|
| [01-initial-page.png](docs/evidence/01-initial-page.png) | Clean starting state |
| [02-empty-cart-error.png](docs/evidence/02-empty-cart-error.png) | Empty-cart message, typed name kept |
| [03-name-error.png](docs/evidence/03-name-error.png) | Blank-name message, cart kept |
| [04-confirmation.png](docs/evidence/04-confirmation.png) | Confirmation with reference, name and amount |
| [DEF-01-before.png](docs/evidence/DEF-01-before.png) | Before the fix: one Remove click on Notebook did nothing (Mug qty 3, total $45.49) |
| [05-mobile-375px.png](docs/evidence/05-mobile-375px.png) | Layout at 375px |

## Manual test evidence

These were captured in Chrome on 29 Nov 2026. MT-01 to MT-05 were taken before the style-only
polish, so they show the earlier yellow header. MT-04.png was taken after the DEF-01 fix, on the
final UI.

| File | Test | Shows |
|---|---|---|
| [MT-01.png](docs/evidence/manual/MT-01.png) | MT-01 | Empty cart + name: "Your cart is empty…" error, name kept, total $0.00, no order |
| [MT-02.png](docs/evidence/manual/MT-02.png) | MT-02 | After a rapid double-click: one confirmation `ORD-2E292C55`, Ceramic Mug ×2, $25.00, Place Order disabled, console `window.__ordersPlaced` → 1 |
| [MT-03.png](docs/evidence/manual/MT-03.png) | MT-03 | Spaces-only name: "Please enter your full name.", red border on the field |
| [MT-04.png](docs/evidence/manual/MT-04.png) | MT-04 | After the DEF-01 fix, on the final UI: Notebook removed on the first click, Ceramic Mug ×3, total $37.50 |
| [MT-05-150-typed.png](docs/evidence/manual/MT-05-150-typed.png) | MT-05 | 150 typed in the Notebook bill box, before leaving it |
| [MT-05-150.png](docs/evidence/manual/MT-05-150.png) | MT-05 | After: clamped to 99, total $791.01, "Max 99 per item" on the product card only |
| [MT-05-2.5-typed.png](docs/evidence/manual/MT-05-2.5-typed.png) | MT-05 | 2.5 typed in the bill box, before leaving it |
| [MT-05-2.5.png](docs/evidence/manual/MT-05-2.5.png) | MT-05 | After: reverted to the previous quantity (1), no message |
| [MT-05-0-typed.png](docs/evidence/manual/MT-05-0-typed.png) | MT-05 | 0 typed in the Notebook bill box, before leaving it |
| [MT-05-0.png](docs/evidence/manual/MT-05-0.png) | MT-05 | After: item removed, cart empty, Notebook card back to ADD |

All evidence files are listed in [docs/EVIDENCE.md](docs/EVIDENCE.md). The test plan, manual
test results and defects are in [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## Known limitations

- **Firefox not run on my machine.** Firefox was downloaded by `npx playwright install`, but
  Windows blocked `firefox.exe` from starting (`Permission denied`, likely Smart App Control
  or Defender). Playwright reported `browserType.launch: spawn UNKNOWN`. This is an
  environment restriction, not a test failure, so the `firefox` project was removed from
  `playwright.config.js`. It should run on another machine: add
  `{ name: 'firefox', use: { ...devices['Desktop Firefox'] } }` back to `projects`.
- **Workers capped at 3.** With 6 parallel workers, WebKit tests sometimes timed out on this
  laptop. At 3 workers they are stable. The cause is likely machine load, but this is not
  proven (see the test plan).
- **"Mobile" is emulation.** It is Chromium with Pixel 7 viewport and touch settings, not a
  real device or mobile Safari.
- **Nothing is saved.** The cart is lost on page reload, by design, since there is no backend.
  The order reference is random and only for display.
