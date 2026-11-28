// @ts-check
const path = require('path');
const { test, expect } = require('@playwright/test');

// The page's clock is faked so the ~800ms "Processing…" delay is advanced explicitly with
// page.clock.runFor() — no fixed sleeps, and the in-progress state can be asserted deterministically.
const PROCESSING_MS = 800;
const EVIDENCE_DIR = path.join(__dirname, '..', 'docs', 'evidence');
const ordersPlaced = (page) => page.evaluate(() => window.__ordersPlaced);

/** Save a full-page screenshot to docs/evidence/, only from one project so files are not overwritten. */
async function evidence(page, testInfo, file, project = 'chromium') {
  if (testInfo.project.name !== project) return;
  await page.screenshot({ path: path.join(EVIDENCE_DIR, file), fullPage: true });
}

// Every test gets a brand-new browser context from Playwright (no shared cookies/storage),
// and the app keeps no persisted state, so each test starts from a clean, empty cart.
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T09:00:00Z') });
  await page.goto('/');
  // install() alone lets time keep flowing; pause it so the delay only advances via runFor().
  await page.clock.pauseAt(new Date('2026-01-01T09:00:05Z'));
  // Prove the clean starting state before doing anything.
  expect(await ordersPlaced(page)).toBe(0);
  await expect(page.getByTestId('cart-empty')).toBeVisible();
  await expect(page.getByTestId('order-total')).toHaveText('$0.00');
  await expect(page.getByTestId('confirmation')).toBeHidden();
  await expect(page.getByTestId('add-mug')).toBeVisible();
  await expect(page.getByTestId('add-notebook')).toBeVisible();
});

test.describe('Required checks', () => {
  test('TC-01 successful checkout shows a confirmation with a reference', async ({ page }, testInfo) => {
    await evidence(page, testInfo, '01-initial-page.png');

    await page.getByRole('button', { name: 'Add Ceramic Mug to cart' }).click();
    await expect(page.getByTestId('stepper-qty-mug')).toHaveText('1');
    await expect(page.getByTestId('order-total')).toHaveText('$12.50');

    await page.getByLabel('Full name').fill('Asha Rao');
    const placeOrder = page.getByTestId('place-order');
    await placeOrder.click();

    // During the simulated delay: busy, locked, no confirmation yet.
    await expect(placeOrder).toHaveText('Processing…');
    await expect(placeOrder).toBeDisabled();
    await expect(page.getByTestId('confirmation')).toBeHidden();

    await page.clock.runFor(PROCESSING_MS);

    await expect(page.getByTestId('confirmation')).toBeVisible();
    await expect(page.getByTestId('confirmation-heading')).toHaveText('Order confirmed');
    await expect(page.getByTestId('confirmation-heading')).toBeFocused();
    await expect(page.getByTestId('confirm-name')).toHaveText('Asha Rao');
    await expect(page.getByTestId('order-ref')).toHaveText(/^ORD-[0-9A-F]{8}$/);
    await expect(page.getByTestId('confirm-total')).toHaveText('$12.50');
    await expect(placeOrder).toHaveText('Place Order');
    await expect(placeOrder).toBeDisabled();
    expect(await ordersPlaced(page)).toBe(1);

    await evidence(page, testInfo, '04-confirmation.png');
  });

  test('TC-02 blank required name blocks checkout and keeps the cart', async ({ page }, testInfo) => {
    await page.getByTestId('add-notebook').click();
    await page.getByRole('button', { name: 'Increase quantity of Dotted Notebook' }).click();
    await page.getByLabel('Full name').fill('   '); // whitespace only counts as blank

    await page.getByTestId('place-order').click();

    await expect(page.getByTestId('name-error')).toHaveText('Please enter your full name.');
    await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Full name')).toBeFocused();
    await page.clock.runFor(PROCESSING_MS * 2);
    await expect(page.getByTestId('confirmation')).toBeHidden();
    expect(await ordersPlaced(page)).toBe(0);
    // What the customer entered is preserved.
    await expect(page.getByTestId('qty-notebook')).toHaveValue('2');
    await expect(page.getByTestId('stepper-qty-notebook')).toHaveText('2');
    await expect(page.getByTestId('order-total')).toHaveText('$15.98');

    await evidence(page, testInfo, '03-name-error.png');
  });

  test('TC-03 typing a quantity updates the line total and exact order total', async ({ page }) => {
    await page.getByTestId('add-mug').click();
    await page.getByTestId('add-notebook').click();
    await expect(page.getByTestId('order-total')).toHaveText('$20.49');

    const mugQty = page.getByLabel('Quantity of Ceramic Mug', { exact: true });
    await mugQty.fill('3');
    await mugQty.press('Tab'); // commit the change like a user would

    await expect(page.getByTestId('line-total-mug')).toHaveText('$37.50');
    await expect(page.getByTestId('line-total-notebook')).toHaveText('$7.99');
    await expect(page.getByTestId('order-total')).toHaveText('$45.49'); // 3 x 12.50 + 7.99
    await expect(page.getByTestId('stepper-qty-mug')).toHaveText('3');
  });
});

test.describe('Extra regression checks', () => {
  test('TC-04 empty cart blocks checkout and preserves the typed name', async ({ page }, testInfo) => {
    await page.getByLabel('Full name').fill('Asha Rao');
    await page.getByTestId('place-order').click();

    await expect(page.getByTestId('cart-error')).toContainText('Your cart is empty');
    await page.clock.runFor(PROCESSING_MS * 2);
    await expect(page.getByTestId('confirmation')).toBeHidden();
    expect(await ordersPlaced(page)).toBe(0);
    await expect(page.getByLabel('Full name')).toHaveValue('Asha Rao');

    await evidence(page, testInfo, '02-empty-cart-error.png');
  });

  test('TC-05 double-clicking Place Order produces a single order', async ({ page }) => {
    await page.getByTestId('add-mug').click();
    await page.getByLabel('Full name').fill('Asha Rao');

    const placeOrder = page.getByTestId('place-order');
    const requestSubmit = () =>
      page.getByTestId('checkout-form').evaluate((f) => /** @type {HTMLFormElement} */ (f).requestSubmit());

    await placeOrder.dblclick();
    await expect(placeOrder).toHaveText('Processing…');
    await expect(placeOrder).toBeDisabled();

    // Programmatic submit while still processing (bypasses the disabled button) — must hit the guard.
    await requestSubmit();
    await page.clock.runFor(PROCESSING_MS * 3);

    await expect(page.getByTestId('confirmation')).toBeVisible();
    expect(await ordersPlaced(page)).toBe(1);

    // And once more after the confirmation is shown: no second order, reference unchanged.
    const firstRef = await page.getByTestId('order-ref').textContent();
    await requestSubmit();
    await page.clock.runFor(PROCESSING_MS * 3);
    expect(await ordersPlaced(page)).toBe(1);
    await expect(page.getByTestId('order-ref')).toHaveText(firstRef ?? '');
  });

  test('TC-06 Remove in the bill empties the cart and the card returns to ADD', async ({ page }) => {
    await page.getByTestId('add-mug').click();
    await page.getByRole('button', { name: 'Remove Ceramic Mug' }).click();
    await expect(page.getByTestId('cart-empty')).toBeVisible();
    await expect(page.getByTestId('order-total')).toHaveText('$0.00');
    await expect(page.getByTestId('add-mug')).toBeVisible();
    await expect(page.getByTestId('stepper-mug')).toBeHidden();
  });

  test('TC-07 + and − buttons update line and order totals exactly', async ({ page }) => {
    const inc = (name) => page.getByRole('button', { name: `Increase quantity of ${name}` });
    const dec = (name) => page.getByRole('button', { name: `Decrease quantity of ${name}` });

    await page.getByTestId('add-mug').click();
    await inc('Ceramic Mug').click();
    await inc('Ceramic Mug').click();
    await expect(page.getByTestId('stepper-qty-mug')).toHaveText('3');
    await expect(page.getByTestId('line-total-mug')).toHaveText('$37.50');
    await expect(page.getByTestId('order-total')).toHaveText('$37.50');

    await page.getByTestId('add-notebook').click();
    await inc('Dotted Notebook').click();
    await expect(page.getByTestId('line-total-notebook')).toHaveText('$15.98');
    await expect(page.getByTestId('order-total')).toHaveText('$53.48'); // 37.50 + 15.98

    await dec('Ceramic Mug').click();
    await expect(page.getByTestId('line-total-mug')).toHaveText('$25.00');
    await expect(page.getByTestId('order-total')).toHaveText('$40.98'); // 25.00 + 15.98

    // − at quantity 1 removes the item and the card goes back to ADD.
    await dec('Dotted Notebook').click();
    await dec('Dotted Notebook').click();
    await expect(page.getByTestId('cart-row-notebook')).toHaveCount(0);
    await expect(page.getByTestId('add-notebook')).toBeVisible();
    await expect(page.getByTestId('order-total')).toHaveText('$25.00');
  });

  test('TC-08 + stops at 99 and shows "Max 99 per item"', async ({ page }) => {
    await page.getByTestId('add-mug').click();
    const mugQty = page.getByLabel('Quantity of Ceramic Mug', { exact: true });
    await mugQty.fill('98');
    await mugQty.press('Tab');
    await expect(page.getByTestId('max-msg-mug')).toBeHidden();

    const inc = page.getByRole('button', { name: 'Increase quantity of Ceramic Mug' });
    await inc.click();
    await expect(page.getByTestId('stepper-qty-mug')).toHaveText('99');
    await expect(page.getByTestId('max-msg-mug')).toHaveText('Max 99 per item');
    await expect(inc).toBeDisabled();
    await expect(page.getByTestId('order-total')).toHaveText('$1237.50'); // 99 x 12.50

    await page.getByRole('button', { name: 'Decrease quantity of Ceramic Mug' }).click();
    await expect(page.getByTestId('stepper-qty-mug')).toHaveText('98');
    await expect(page.getByTestId('max-msg-mug')).toBeHidden();
  });

  test('TC-10 editing a quantity then clicking Remove removes the item in one click', async ({ page }) => {
    // Automates MT-04: the quantity change is committed by the same click that hits Remove
    // (no Tab first), so the bill re-renders while that click is in progress.
    await page.getByTestId('add-mug').click();
    await page.getByTestId('add-notebook').click();

    await page.getByLabel('Quantity of Ceramic Mug', { exact: true }).fill('3');
    await page.getByRole('button', { name: 'Remove Dotted Notebook' }).click(); // exactly one click

    await expect(page.getByTestId('cart-row-notebook')).toHaveCount(0);
    await expect(page.getByTestId('add-notebook')).toBeVisible();
    await expect(page.getByTestId('qty-mug')).toHaveValue('3');
    await expect(page.getByTestId('line-total-mug')).toHaveText('$37.50');
    await expect(page.getByTestId('order-total')).toHaveText('$37.50');
  });

  test('TC-09 layout fits a 375px phone without horizontal scroll', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'mobile project only');
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByTestId('add-mug').click();
    await page.getByTestId('add-notebook').click();
    await page.getByLabel('Full name').fill('Asha Rao');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await evidence(page, testInfo, '05-mobile-375px.png', 'mobile');
  });
});
