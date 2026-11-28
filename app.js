'use strict';

// Synthetic products. Prices are stored in integer cents to avoid floating-point rounding errors.
const PRODUCTS = [
  { id: 'mug', name: 'Ceramic Mug', priceCents: 1250, icon: '☕' },
  { id: 'notebook', name: 'Dotted Notebook', priceCents: 799, icon: '📓' },
];
const MIN_QTY = 1;
const MAX_QTY = 99;

const state = {
  cart: new Map(), // productId -> quantity
  orderPlaced: false,
};

const $ = (id) => document.getElementById(id);
const formatMoney = (cents) => '$' + (cents / 100).toFixed(2);
const productById = (id) => PRODUCTS.find((p) => p.id === id);

function lineTotalCents(productId) {
  return productById(productId).priceCents * state.cart.get(productId);
}

function orderTotalCents() {
  let total = 0;
  for (const id of state.cart.keys()) total += lineTotalCents(id);
  return total;
}

function generateReference() {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return 'ORD-' + hex;
}

// ---------- cart actions ----------
function addItem(id) {
  if (state.orderPlaced) return;
  const current = state.cart.get(id) || 0;
  state.cart.set(id, Math.min(current + 1, MAX_QTY));
  clearError('cart');
  render();
}

function removeItem(id) {
  if (state.orderPlaced) return;
  state.cart.delete(id);
  render();
}

// Product-card stepper: + caps at MAX_QTY, − at 1 removes the item (card returns to ADD).
function increaseItem(id) {
  if (state.orderPlaced || !state.cart.has(id)) return;
  state.cart.set(id, Math.min(state.cart.get(id) + 1, MAX_QTY));
  render();
}

function decreaseItem(id) {
  if (state.orderPlaced || !state.cart.has(id)) return;
  const next = state.cart.get(id) - 1;
  if (next < MIN_QTY) state.cart.delete(id);
  else state.cart.set(id, next);
  render();
}

function setQuantity(id, raw) {
  if (state.orderPlaced) return;
  const qty = Number(raw);
  if (!Number.isInteger(qty) || raw === '') {
    render(); // revert the input to the last valid quantity
    return;
  }
  if (qty <= 0) {
    state.cart.delete(id);
  } else {
    state.cart.set(id, Math.min(qty, MAX_QTY));
  }
  render();
}

// ---------- validation ----------
function showError(kind, message) {
  const el = $(kind + '-error');
  el.textContent = message;
  el.hidden = false;
  if (kind === 'name') $('customer-name').setAttribute('aria-invalid', 'true');
}

function clearError(kind) {
  const el = $(kind + '-error');
  el.textContent = '';
  el.hidden = true;
  if (kind === 'name') $('customer-name').removeAttribute('aria-invalid');
}

function validate() {
  let ok = true;
  const name = $('customer-name').value.trim();
  if (state.cart.size === 0) {
    showError('cart', 'Your cart is empty. Add at least one item before placing your order.');
    ok = false;
  } else {
    clearError('cart');
  }
  if (name === '') {
    showError('name', 'Please enter your full name.');
    ok = false;
  } else {
    clearError('name');
  }
  return ok;
}

// ---------- checkout ----------
const PROCESSING_DELAY_MS = 800; // simulated "payment/processing" time (no real backend)
window.__ordersPlaced = 0; // test hook: number of orders actually completed

function placeOrder(event) {
  event.preventDefault();
  // Guard first and synchronously, so a rapid second click/submit can never create a second order.
  if (state.orderPlaced) return;
  if (!validate()) {
    if (!$('name-error').hidden) $('customer-name').focus();
    return;
  }
  // Lock BEFORE the delay: any click/submit during processing hits the guard above.
  state.orderPlaced = true;
  const button = $('place-order');
  button.disabled = true;
  button.textContent = 'Processing…';

  // Snapshot what is being ordered at the moment the customer clicked.
  const name = $('customer-name').value.trim();
  const total = formatMoney(orderTotalCents());

  setTimeout(() => {
    window.__ordersPlaced += 1;
    $('confirm-name').textContent = name;
    $('order-ref').textContent = generateReference();
    $('confirm-total').textContent = total;
    $('confirmation').hidden = false;
    button.textContent = 'Place Order'; // stays disabled
    render();
    $('confirmation-heading').focus();
  }, PROCESSING_DELAY_MS);
}

function startNewOrder() {
  state.cart.clear();
  state.orderPlaced = false;
  $('customer-name').value = '';
  $('customer-name').disabled = false;
  $('place-order').disabled = false;
  $('confirmation').hidden = true;
  clearError('name');
  clearError('cart');
  render();
}

// ---------- rendering ----------
function renderProducts() {
  const list = $('products');
  list.innerHTML = '';
  // Cards are built once and updated in place by updateProductCards(), so keyboard focus
  // on the stepper buttons is not lost when the quantity changes.
  for (const p of PRODUCTS) {
    const li = document.createElement('li');
    li.className = 'product';
    li.dataset.testid = 'product-' + p.id;
    li.innerHTML = `
      <div class="product-icon" aria-hidden="true"></div>
      <div class="product-name"></div>
      <div class="product-foot">
        <span class="product-price"></span>
        <span class="product-action">
          <button type="button" class="btn-add">ADD</button>
          <span class="stepper" role="group" hidden>
            <button type="button" class="dec">−</button>
            <span class="qty" aria-live="polite"></span>
            <button type="button" class="inc">+</button>
          </span>
        </span>
      </div>
      <p class="max-msg" role="status" hidden>Max 99 per item</p>`;
    li.querySelector('.product-icon').textContent = p.icon;
    li.querySelector('.product-name').textContent = p.name;
    li.querySelector('.product-price').textContent = formatMoney(p.priceCents);

    const add = li.querySelector('.btn-add');
    add.setAttribute('aria-label', `Add ${p.name} to cart`);
    add.dataset.testid = 'add-' + p.id;
    add.addEventListener('click', () => {
      addItem(p.id);
      li.querySelector('.inc').focus();
    });

    const stepper = li.querySelector('.stepper');
    stepper.setAttribute('aria-label', `${p.name} in cart`);
    stepper.dataset.testid = 'stepper-' + p.id;
    li.querySelector('.qty').dataset.testid = 'stepper-qty-' + p.id;

    const dec = li.querySelector('.dec');
    dec.setAttribute('aria-label', `Decrease quantity of ${p.name}`);
    dec.dataset.testid = 'dec-' + p.id;
    dec.addEventListener('click', () => {
      decreaseItem(p.id);
      if (!state.cart.has(p.id)) add.focus();
    });

    const inc = li.querySelector('.inc');
    inc.setAttribute('aria-label', `Increase quantity of ${p.name}`);
    inc.dataset.testid = 'inc-' + p.id;
    inc.addEventListener('click', () => increaseItem(p.id));

    li.querySelector('.max-msg').dataset.testid = 'max-msg-' + p.id;
    list.appendChild(li);
  }
}

function updateProductCards() {
  for (const p of PRODUCTS) {
    const li = document.querySelector(`[data-testid="product-${p.id}"]`);
    const qty = state.cart.get(p.id) || 0;
    const inCart = qty > 0;
    li.querySelector('.btn-add').hidden = inCart;
    li.querySelector('.btn-add').disabled = state.orderPlaced;
    li.querySelector('.stepper').hidden = !inCart;
    li.querySelector('.qty').textContent = String(qty);
    li.querySelector('.dec').disabled = state.orderPlaced;
    li.querySelector('.inc').disabled = state.orderPlaced || qty >= MAX_QTY;
    li.querySelector('.max-msg').hidden = qty < MAX_QTY;
  }
}

// DEF-01 fix: bill rows are created once per item and then updated in place. Rebuilding every
// row on each render replaced the Remove button under the pointer when a quantity edit was
// committed by the same click (blur -> change -> render), so that first click was lost.
function createBillRow(id) {
    const p = productById(id);
    const tr = document.createElement('tr');
    tr.dataset.testid = 'cart-row-' + id;

    const nameTd = document.createElement('td');
    nameTd.textContent = p.name;
    const priceSpan = document.createElement('span');
    priceSpan.className = 'item-price';
    priceSpan.textContent = formatMoney(p.priceCents) + ' each';
    nameTd.appendChild(priceSpan);

    const qtyTd = document.createElement('td');
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.min = String(MIN_QTY);
    qtyInput.max = String(MAX_QTY);
    qtyInput.step = '1';
    qtyInput.setAttribute('aria-label', `Quantity of ${p.name}`);
    qtyInput.dataset.testid = 'qty-' + id;
    qtyInput.addEventListener('change', (e) => setQuantity(id, e.target.value));
    qtyTd.appendChild(qtyInput);

    const lineTd = document.createElement('td');
    lineTd.className = 'num';
    const lineSpan = document.createElement('span');
    lineSpan.dataset.testid = 'line-total-' + id;
    lineTd.appendChild(lineSpan);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'link';
    removeBtn.textContent = 'Remove';
    removeBtn.setAttribute('aria-label', `Remove ${p.name}`);
    removeBtn.dataset.testid = 'remove-' + id;
    removeBtn.addEventListener('click', () => removeItem(id));
    lineTd.appendChild(document.createElement('br'));
    lineTd.appendChild(removeBtn);

    tr.append(nameTd, qtyTd, lineTd);
    return tr;
}

function render() {
  const body = $('cart-body');
  // Drop rows for items no longer in the cart.
  for (const tr of Array.from(body.children)) {
    if (!state.cart.has(tr.dataset.testid.replace('cart-row-', ''))) tr.remove();
  }
  // Update existing rows in place; append rows for newly added items (keeps cart order).
  for (const [id, qty] of state.cart) {
    let tr = body.querySelector(`[data-testid="cart-row-${id}"]`);
    if (!tr) {
      tr = createBillRow(id);
      body.appendChild(tr);
    }
    const qtyInput = tr.querySelector(`[data-testid="qty-${id}"]`);
    qtyInput.value = String(qty); // also reverts an invalid entry such as 2.5
    qtyInput.disabled = state.orderPlaced;
    tr.querySelector(`[data-testid="line-total-${id}"]`).textContent = formatMoney(lineTotalCents(id));
    tr.querySelector(`[data-testid="remove-${id}"]`).disabled = state.orderPlaced;
  }

  const empty = state.cart.size === 0;
  $('cart-empty').hidden = !empty;
  $('cart-table').hidden = empty;
  $('order-total').textContent = formatMoney(orderTotalCents());

  updateProductCards();
  $('customer-name').disabled = state.orderPlaced;
}

renderProducts();
render();
$('checkout-form').addEventListener('submit', placeOrder);
$('customer-name').addEventListener('input', () => {
  if ($('customer-name').value.trim() !== '') clearError('name');
});
$('new-order').addEventListener('click', startNewOrder);
