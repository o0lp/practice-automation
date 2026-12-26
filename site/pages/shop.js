import { $, api, byId, h, money, on, say, showErrors } from '/assets/site.js';

let latest = 0;
let orderKey = crypto.randomUUID();
async function loadProducts() {
  const request = ++latest;
  const [sort, order] = byId('shop-sort').value.split('-');
  const query = new URLSearchParams({ limit: 100, sort, order });
  if (byId('shop-search').value) query.set('q', byId('shop-search').value);
  if (byId('shop-category').value) query.set('category', byId('shop-category').value);
  const { data } = await api(`/products?${query}`);
  if (request !== latest) return;
  say('shop-status', `${data.total} ${data.total === 1 ? 'product' : 'products'}`);
  byId('products').replaceChildren(...data.items.map((product) => h('li', { 'data-testid': 'product', 'data-id': product.id },
    h('h3', { 'data-testid': 'product-name' }, product.name), h('p', { 'data-testid': 'product-description' }, product.description), h('span', { 'data-testid': 'product-price' }, money(product.price)),
    h('span', { class: 'hint', 'data-testid': 'product-stock' }, product.stock ? `${product.stock} in stock` : 'Out of stock'),
    h('button', { type: 'button', 'data-testid': 'add-to-cart', disabled: product.stock === 0, 'aria-label': `Add to cart: ${product.name}`, onclick: () => change('/cart/items', 'POST', { productId: product.id }) }, 'Add to cart'))));
}

function drawCart(cart) {
  say('cart-count', cart.count);
  byId('cart-empty').hidden = cart.count > 0;
  byId('cart').hidden = cart.count === 0;
  byId('checkout').disabled = cart.count === 0;
  if (cart.count === 0) byId('checkout-section').hidden = true;
  byId('cart-lines').replaceChildren(...cart.items.map((item) => h('tr', { 'data-testid': 'cart-line' },
    h('td', { 'data-testid': 'cart-name' }, item.name),
    h('td', { 'data-testid': 'cart-quantity-cell' }, h('input', { type: 'number', min: 1, max: 99, value: item.quantity, 'aria-label': `Quantity of ${item.name}`, 'data-testid': 'cart-quantity', onchange: ({ target }) => change(`/cart/items/${item.productId}`, 'PATCH', { quantity: Number(target.value) }) })),
    h('td', { class: 'number', 'data-testid': 'cart-line-total' }, money(item.lineTotal)),
    h('td', { 'data-testid': 'cart-actions' }, h('button', { type: 'button', class: 'quiet', 'data-testid': 'remove-from-cart', 'aria-label': `Remove ${item.name}`, onclick: () => change(`/cart/items/${item.productId}`, 'DELETE') }, 'Remove')))));
  for (const name of ['subtotal', 'shipping', 'tax', 'total']) say(name, money(cart[name]));
  say('discount', cart.discount ? `−${money(cart.discount)}` : money(0));
}
const loadCart = async () => drawCart((await api('/cart')).data);

async function change(path, method, body) {
  const { ok, data } = await api(path, { method, body });
  say('cart-error', ok ? '' : data.errors?.[0].message ?? data.detail);
  if (ok) drawCart(data); else await loadCart();
}

let typing;
on('shop-search', 'input', () => { clearTimeout(typing); typing = setTimeout(loadProducts, 250); });
for (const id of ['shop-category', 'shop-sort']) on(id, 'change', loadProducts);
$('#coupon').addEventListener('submit', (event) => { event.preventDefault(); change('/cart/coupon', 'POST', { code: byId('coupon').value }); });
on('checkout', 'click', () => { byId('checkout-section').hidden = false; byId('confirmation').hidden = true; orderKey = crypto.randomUUID(); byId('name').focus(); });

const form = $('#order');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { number, expiry, cvc, ...customer } = Object.fromEntries(new FormData(form));
  byId('place-order').disabled = true;
  const { ok, data } = await api('/orders', { method: 'POST', headers: { 'idempotency-key': orderKey }, body: { customer, card: { number, expiry, cvc } } });
  byId('place-order').disabled = false;
  showErrors(form, data.errors);
  say('order-error', ok || data.errors ? '' : data.detail);
  if (!ok) return;
  form.reset();
  byId('checkout-section').hidden = true;
  byId('confirmation').hidden = false;
  say('order-id', data.id);
  say('order-total', money(data.total));
  await Promise.all([loadCart(), loadProducts()]);
});
await Promise.all([loadProducts(), loadCart()]);
