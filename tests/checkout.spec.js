// @ts-check
const { test, expect } = require('@playwright/test');

// Every test gets a brand-new browser context from Playwright (no shared cookies/storage),
// and the app keeps no persisted state, so each test starts from a clean, empty cart.
// The page's clock is faked so the ~800ms "Processing…" delay is advanced explicitly with
// page.clock.runFor() — no fixed sleeps, and the in-progress state can be asserted deterministically.
const PROCESSING_MS = 800;
const ordersPlaced = (page) => page.evaluate(() => window.__ordersPlaced);

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  expect(await ordersPlaced(page)).toBe(0);
  // Prove the clean starting state before doing anything.
  await expect(page.getByTestId('cart-empty')).toBeVisible();
  await expect(page.getByTestId('order-total')).toHaveText('$0.00');
  await expect(page.getByTestId('confirmation')).toBeHidden();
});

test.describe('Required checks', () => {
  test('TC-01 successful checkout shows exactly one confirmation with a reference', async ({ page }) => {
    await page.getByTestId('add-mug').click();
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
    await expect(page.getByTestId('confirmation-heading')).toBeFocused();
    await expect(page.getByTestId('confirm-name')).toHaveText('Asha Rao');
    await expect(page.getByTestId('order-ref')).toHaveText(/^ORD-[0-9A-F]{8}$/);
    await expect(page.getByTestId('confirm-total')).toHaveText('$12.50');
    await expect(placeOrder).toHaveText('Place Order');
    await expect(placeOrder).toBeDisabled();
    expect(await ordersPlaced(page)).toBe(1);
  });

  test('TC-02 blank required name blocks checkout and keeps the cart', async ({ page }) => {
    await page.getByTestId('add-notebook').click();
    await page.getByTestId('add-notebook').click();
    await page.getByLabel('Full name').fill('   '); // whitespace only counts as blank

    await page.getByRole('button', { name: 'Place Order' }).click();

    await expect(page.getByTestId('name-error')).toHaveText('Please enter your full name.');
    await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Full name')).toBeFocused();
    await expect(page.getByTestId('confirmation')).toBeHidden();
    // What the customer entered is preserved.
    await expect(page.getByTestId('qty-notebook')).toHaveValue('2');
    await expect(page.getByTestId('order-total')).toHaveText('$15.98');
  });

  test('TC-03 changing a quantity updates the line total and exact order total', async ({ page }) => {
    await page.getByTestId('add-mug').click();
    await page.getByTestId('add-notebook').click();
    await expect(page.getByTestId('order-total')).toHaveText('$20.49');

    await page.getByLabel('Quantity of Ceramic Mug').fill('3');
    await page.getByLabel('Quantity of Ceramic Mug').press('Tab'); // commit the change like a user would

    await expect(page.getByTestId('line-total-mug')).toHaveText('$37.50');
    await expect(page.getByTestId('line-total-notebook')).toHaveText('$7.99');
    await expect(page.getByTestId('order-total')).toHaveText('$45.49'); // 3 x 12.50 + 7.99
  });
});

test.describe('Extra regression checks (from manual testing)', () => {
  test('TC-04 empty cart blocks checkout and preserves the typed name', async ({ page }) => {
    await page.getByLabel('Full name').fill('Asha Rao');
    await page.getByRole('button', { name: 'Place Order' }).click();

    await expect(page.getByTestId('cart-error')).toContainText('Your cart is empty');
    await expect(page.getByTestId('confirmation')).toBeHidden();
    await expect(page.getByLabel('Full name')).toHaveValue('Asha Rao');
  });

  test('TC-05 double-clicking Place Order produces a single confirmation', async ({ page }) => {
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

  test('TC-06 removing the last item returns to an empty cart and $0.00', async ({ page }) => {
    await page.getByTestId('add-mug').click();
    await page.getByRole('button', { name: 'Remove Ceramic Mug' }).click();
    await expect(page.getByTestId('cart-empty')).toBeVisible();
    await expect(page.getByTestId('order-total')).toHaveText('$0.00');
  });
});
