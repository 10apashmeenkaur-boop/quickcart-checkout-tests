'use strict';

// Synthetic products. Prices are stored in integer cents to avoid floating-point rounding errors.
const PRODUCTS = [
  { id: 'mug', name: 'Ceramic Mug', priceCents: 1250 },
  { id: 'notebook', name: 'Dotted Notebook', priceCents: 799 },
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
  for (const p of PRODUCTS) {
    const li = document.createElement('li');
    li.dataset.testid = 'product-' + p.id;
    li.innerHTML = `<span><span class="name"></span> — <span class="price"></span></span>`;
    li.querySelector('.name').textContent = p.name;
    li.querySelector('.price').textContent = formatMoney(p.priceCents);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Add to cart';
    btn.setAttribute('aria-label', `Add ${p.name} to cart`);
    btn.dataset.testid = 'add-' + p.id;
    btn.addEventListener('click', () => addItem(p.id));
    li.appendChild(btn);
    list.appendChild(li);
  }
}

function render() {
  const body = $('cart-body');
  body.innerHTML = '';
  for (const [id, qty] of state.cart) {
    const p = productById(id);
    const tr = document.createElement('tr');
    tr.dataset.testid = 'cart-row-' + id;

    const nameTd = document.createElement('td');
    nameTd.textContent = p.name;

    const priceTd = document.createElement('td');
    priceTd.textContent = formatMoney(p.priceCents);

    const qtyTd = document.createElement('td');
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.min = String(MIN_QTY);
    qtyInput.max = String(MAX_QTY);
    qtyInput.step = '1';
    qtyInput.value = String(qty);
    qtyInput.disabled = state.orderPlaced;
    qtyInput.setAttribute('aria-label', `Quantity of ${p.name}`);
    qtyInput.dataset.testid = 'qty-' + id;
    qtyInput.addEventListener('change', (e) => setQuantity(id, e.target.value));
    qtyTd.appendChild(qtyInput);

    const lineTd = document.createElement('td');
    lineTd.dataset.testid = 'line-total-' + id;
    lineTd.textContent = formatMoney(lineTotalCents(id));

    const removeTd = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = 'Remove';
    removeBtn.disabled = state.orderPlaced;
    removeBtn.setAttribute('aria-label', `Remove ${p.name}`);
    removeBtn.dataset.testid = 'remove-' + id;
    removeBtn.addEventListener('click', () => removeItem(id));
    removeTd.appendChild(removeBtn);

    tr.append(nameTd, priceTd, qtyTd, lineTd, removeTd);
    body.appendChild(tr);
  }

  const empty = state.cart.size === 0;
  $('cart-empty').hidden = !empty;
  $('cart-table').hidden = empty;
  $('order-total').textContent = formatMoney(orderTotalCents());

  document.querySelectorAll('[data-testid^="add-"]').forEach((b) => { b.disabled = state.orderPlaced; });
  $('customer-name').disabled = state.orderPlaced;
}

renderProducts();
render();
$('checkout-form').addEventListener('submit', placeOrder);
$('customer-name').addEventListener('input', () => {
  if ($('customer-name').value.trim() !== '') clearError('name');
});
$('new-order').addEventListener('click', startNewOrder);
