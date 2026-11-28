# QuickCart Mini Checkout — Browser Test Suite

A single-page checkout for a fictional store, **QuickCart**, plus an automated Playwright
browser test suite and a written test plan.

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

Video walkthrough: <LOOM LINK>

## Project layout

```
index.html              checkout page
app.js                  cart, totals, validation, order guard
style.css               QuickCart styling (works at 375px)
playwright.config.js    browser projects, local web server
tests/checkout.spec.js  automated tests TC-01 … TC-09
docs/TEST_PLAN.md       risks, test cases, traceability, manual results, defects
docs/test-run-output.txt raw output of the run reported below
docs/evidence/          screenshots saved by the tests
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

Command `npm test`, run on 2026-11-29 01:35 IST, after the style-only polish, on Windows 11 with Node v22.23.1 and
Playwright 1.65.1. Raw output is in [docs/test-run-output.txt](docs/test-run-output.txt).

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

**Total: 27 tests: 25 passed, 2 skipped (by design), 0 failed. Time 21.0 s with 3 workers.**

Evidence screenshots (written by the tests):

| File | Shows |
|---|---|
| [01-initial-page.png](docs/evidence/01-initial-page.png) | Clean starting state |
| [02-empty-cart-error.png](docs/evidence/02-empty-cart-error.png) | Empty-cart message, typed name kept |
| [03-name-error.png](docs/evidence/03-name-error.png) | Blank-name message, cart kept |
| [04-confirmation.png](docs/evidence/04-confirmation.png) | Confirmation with reference, name and amount |
| [05-mobile-375px.png](docs/evidence/05-mobile-375px.png) | Layout at 375px |

The test plan, manual test results and defects are in [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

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
