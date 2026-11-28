# Evidence index

Every evidence file in this repo, what produced it, and what it shows.

## Automated run output

| File | Produced by | Shows |
|---|---|---|
| [test-run-output.txt](test-run-output.txt) | `npm test`, 2026-11-29 01:54 IST, after the DEF-01 fix | 30 tests: 28 passed, 2 skipped (TC-09 is mobile-only), 0 failed |

## Screenshots saved by the tests

These are regenerated on every `npm test`.

| File | Test | Shows |
|---|---|---|
| [01-initial-page.png](evidence/01-initial-page.png) | TC-01 (Chromium) | Clean starting state: empty cart, $0.00 |
| [02-empty-cart-error.png](evidence/02-empty-cart-error.png) | TC-04 (Chromium) | Empty-cart message, typed name kept |
| [03-name-error.png](evidence/03-name-error.png) | TC-02 (Chromium) | Blank-name message, cart kept |
| [04-confirmation.png](evidence/04-confirmation.png) | TC-01 (Chromium) | Confirmation with reference, name and amount |
| [05-mobile-375px.png](evidence/05-mobile-375px.png) | TC-09 (Pixel 7) | Layout at 375px, no horizontal scroll |

## DEF-01 (Remove needs a second click right after editing another item's quantity)

| File | Shows |
|---|---|
| [DEF-01-before.txt](evidence/DEF-01-before.txt) | Before the fix: TC-10 with `--repeat-each=3` failed 9 of 9 on Chromium, WebKit and Pixel 7 (`Expected: 0, Received: 1` Notebook rows) |
| [DEF-01-before.png](evidence/DEF-01-before.png) | Before the fix, after one Remove click: Notebook still in the bill, Mug qty 3, total $45.49 |
| [DEF-01-after.txt](evidence/DEF-01-after.txt) | After the fix (`153eada`): TC-10 passed 15 of 15 with `--repeat-each=5`; full suite 28 passed, 2 skipped, 0 failed |

## Manual tests (Chrome, 29 Nov 2026, before the style-only polish)

| File | Test | Shows |
|---|---|---|
| [MT-01.png](evidence/manual/MT-01.png) | MT-01 | Empty cart + name: empty-cart error, name kept, no order |
| [MT-02.png](evidence/manual/MT-02.png) | MT-02 | Rapid double-click: one confirmation `ORD-2E292C55`, Ceramic Mug ×2, $25.00, Place Order disabled, `window.__ordersPlaced` → 1 |
| [MT-03.png](evidence/manual/MT-03.png) | MT-03 | Spaces-only name: "Please enter your full name.", red border |
| [MT-04.png](evidence/manual/MT-04.png) | MT-04 (after fix, final UI) | Notebook removed on the first click; Ceramic Mug ×3, total $37.50, Notebook card back to ADD |
| [MT-05-150-typed.png](evidence/manual/MT-05-150-typed.png) | MT-05 | 150 typed in the bill box |
| [MT-05-150.png](evidence/manual/MT-05-150.png) | MT-05 | Clamped to 99, total $791.01, "Max 99 per item" on the product card |
| [MT-05-2.5-typed.png](evidence/manual/MT-05-2.5-typed.png) | MT-05 | 2.5 typed in the bill box |
| [MT-05-2.5.png](evidence/manual/MT-05-2.5.png) | MT-05 | Reverted to the previous quantity (1), no message |
| [MT-05-0-typed.png](evidence/manual/MT-05-0-typed.png) | MT-05 | 0 typed in the bill box |
| [MT-05-0.png](evidence/manual/MT-05-0.png) | MT-05 | Item removed, cart empty, card back to ADD |

MT-01 to MT-05 were captured before the style-only polish, and MT-04.png after the fix on the
final UI. The first MT-04 run, the manual re-check that reproduced DEF-01, MT-06 and the -1 case
in MT-05 have no screenshots; their results are recorded in [TEST_PLAN.md §7](TEST_PLAN.md).
DEF-01's before state is shown by the automated DEF-01-before.png.
