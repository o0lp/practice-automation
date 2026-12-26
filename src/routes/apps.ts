import { z } from 'zod';
import { Problem, notFound } from '../problem.ts';
import { route, type Definition } from '../registry.ts';
import { MAX_ITEMS, money, pushCapped, type Order, type OrderLine, type State } from '../state.ts';

const isoDate = z.iso.date('Use the format YYYY-MM-DD.');
const required = (max = 100) => z.string().trim().min(1, 'Required.').max(max);

// ---------------------------------------------------------------- Shop

const COUPONS: Record<string, { percent?: number; freeShipping?: boolean }> = { SAVE10: { percent: 10 }, FREESHIP: { freeShipping: true } };
const TAX = 0.08;
const SHIPPING = 7.5;
const FREE_SHIPPING_FROM = 100;

const line = z.object({ productId: z.int(), name: z.string(), quantity: z.int(), unitPrice: z.number(), lineTotal: z.number() });
const totals = { subtotal: z.number(), discount: z.number(), shipping: z.number(), tax: z.number(), total: z.number() };
const cartSchema = z.object({ items: z.array(line), coupon: z.string().nullable(), count: z.int(), ...totals });
const customer = z.object({ name: required(), email: z.email('Enter a valid email address.').max(120), address: required(200), city: required(), postcode: required(12), country: required(60) });
const orderSchema = z.object({ id: z.int(), status: z.enum(['confirmed', 'cancelled']), placedAt: z.string(), lines: z.array(line), ...totals, customer, cardLast4: z.string() });

export function cartView(db: State) {
  const items: OrderLine[] = db.cart.items.flatMap(({ productId, quantity }) => {
    const product = db.products.find((p) => p.id === productId);
    return product ? [{ productId, name: product.name, quantity, unitPrice: product.price, lineTotal: money(product.price * quantity) }] : [];
  });
  const coupon = db.cart.coupon ? COUPONS[db.cart.coupon] : undefined;
  const subtotal = money(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const discount = money(subtotal * ((coupon?.percent ?? 0) / 100));
  const shipping = items.length === 0 || coupon?.freeShipping || subtotal - discount >= FREE_SHIPPING_FROM ? 0 : SHIPPING;
  const tax = money((subtotal - discount) * TAX);
  return { items, coupon: db.cart.coupon, count: items.reduce((sum, item) => sum + item.quantity, 0), subtotal, discount, shipping, tax, total: money(subtotal - discount + shipping + tax) };
}

function setQuantity(db: State, productId: number, quantity: number) {
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw notFound(`Product ${productId}`);
  if (quantity > product.stock) throw new Problem(409, 'Not enough stock', product.stock === 0 ? `${product.name} is out of stock.` : `Only ${product.stock} of ${product.name} left.`);
  const existing = db.cart.items.find((item) => item.productId === productId);
  if (existing) existing.quantity = quantity;
  else db.cart.items.push({ productId, quantity });
}

const quantity = z.int().min(1, 'Must be at least 1.').max(99, 'Must be at most 99.');

const shopRoutes: Definition[] = [
  route({
    method: 'get', path: '/api/cart', tag: 'Shop', summary: 'Read the cart', description: `Tax is ${TAX * 100}%. Shipping is $${SHIPPING.toFixed(2)}, or free from $${FREE_SHIPPING_FROM}.`,
    responses: { 200: { description: 'The cart and its totals', schema: cartSchema } }, handler: ({ c, db }) => c.json(cartView(db)),
  }),
  route({
    method: 'post', path: '/api/cart/items', tag: 'Shop', summary: 'Add to the cart', body: z.object({ productId: z.int(), quantity: quantity.default(1) }),
    responses: { 201: { description: 'The cart', schema: cartSchema }, 404: 'No such product', 409: 'Not enough stock' },
    handler: ({ c, db, body }) => {
      const inCart = db.cart.items.find((item) => item.productId === body.productId)?.quantity ?? 0;
      setQuantity(db, body.productId, inCart + body.quantity);
      return c.json(cartView(db), 201);
    },
  }),
  route({
    method: 'patch', path: '/api/cart/items/{productId}', tag: 'Shop', summary: 'Change a quantity', body: z.object({ quantity }),
    responses: { 200: { description: 'The cart', schema: cartSchema }, 404: 'The product is not in the cart', 409: 'Not enough stock' },
    handler: ({ c, db, body, param }) => {
      const item = db.cart.items.find((candidate) => String(candidate.productId) === param('productId'));
      if (!item) throw notFound('That cart item');
      setQuantity(db, item.productId, body.quantity);
      return c.json(cartView(db));
    },
  }),
  route({
    method: 'delete', path: '/api/cart/items/{productId}', tag: 'Shop', summary: 'Remove from the cart', responses: { 200: { description: 'The cart', schema: cartSchema }, 404: 'The product is not in the cart' },
    handler: ({ c, db, param }) => {
      const index = db.cart.items.findIndex((item) => String(item.productId) === param('productId'));
      if (index < 0) throw notFound('That cart item');
      db.cart.items.splice(index, 1);
      return c.json(cartView(db));
    },
  }),
  route({
    method: 'delete', path: '/api/cart', tag: 'Shop', summary: 'Empty the cart', responses: { 204: 'Emptied' },
    handler: ({ c, db }) => { db.cart = { items: [], coupon: null }; return c.body(null, 204); },
  }),
  route({
    method: 'post', path: '/api/cart/coupon', tag: 'Shop', summary: 'Apply a coupon', description: '`SAVE10` takes 10% off. `FREESHIP` removes shipping. `EXPIRED` has expired.', body: z.object({ code: required(30) }),
    responses: { 200: { description: 'The cart', schema: cartSchema }, 422: 'The coupon does not work' },
    handler: ({ c, db, body }) => {
      const code = body.code.toUpperCase();
      const message = code === 'EXPIRED' ? 'This coupon has expired.' : 'This coupon does not exist.';
      if (!Object.hasOwn(COUPONS, code)) throw new Problem(422, 'Coupon not applied', message, [{ field: 'code', message }]);
      db.cart.coupon = code;
      return c.json(cartView(db));
    },
  }),
  route({
    method: 'post', path: '/api/orders', tag: 'Shop', summary: 'Check out',
    description: 'Orders what is in the cart. Only two card numbers are accepted: `4242424242424242` succeeds and `4000000000000002` is declined. Never send a real card number.',
    headers: { 'Idempotency-Key': 'Repeat a request with the same key and body to get the first order back instead of a second one.' },
    body: z.object({
      customer,
      card: z.object({
        number: z.string().transform((value) => value.replace(/[\s-]/g, '')).refine((value) => ['4242424242424242', '4000000000000002'].includes(value), 'Use one of the practice card numbers.'),
        expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use the format MM/YY.').refine((value) => {
          const [month = '', year = ''] = value.split('/');
          return Date.UTC(2000 + Number(year), Number(month)) > Date.now();
        }, 'This card has expired.'),
        cvc: z.string().regex(/^\d{3}$/, 'Enter the 3 digits.'),
      }),
    }),
    responses: { 201: { description: 'Ordered', schema: orderSchema }, 200: 'The same Idempotency-Key was used before; this is that order', 402: 'The card was declined', 409: 'The cart is empty, stock ran out, or the key was used with another body', 422: 'A field is not valid' },
    handler: ({ c, db, body }) => {
      const key = c.req.header('idempotency-key')?.slice(0, 100);
      const fingerprint = JSON.stringify([body.customer, body.card.number.slice(-4)]);
      const earlier = key && db.idempotency.find((entry) => entry.key === key);
      if (earlier) {
        if (earlier.fingerprint !== fingerprint) throw new Problem(409, 'Key already used', 'This Idempotency-Key was used with a different body.');
        c.header('idempotent-replayed', 'true');
        return c.json(db.orders.find((order) => order.id === earlier.orderId), 200);
      }
      const { items, coupon: _coupon, count: _count, ...amounts } = cartView(db);
      if (items.length === 0) throw new Problem(409, 'Cart is empty', 'Add something to the cart first.');
      for (const item of items) setQuantity(db, item.productId, item.quantity);
      if (body.card.number === '4000000000000002') throw new Problem(402, 'Card declined', 'Your card was declined. Try another card.');
      for (const item of items) db.products.find((p) => p.id === item.productId)!.stock -= item.quantity;
      const order: Order = { id: db.nextId++, status: 'confirmed', placedAt: new Date().toISOString(), lines: items, ...amounts, customer: body.customer, cardLast4: body.card.number.slice(-4) };
      pushCapped(db.orders, order, 100);
      if (key) pushCapped(db.idempotency, { key, fingerprint, orderId: order.id }, 100);
      db.cart = { items: [], coupon: null };
      c.header('location', `/api/orders/${order.id}`);
      return c.json(order, 201);
    },
  }),
  route({
    method: 'get', path: '/api/orders', tag: 'Shop', summary: 'List orders, newest first', responses: { 200: { description: 'The orders', schema: z.object({ items: z.array(orderSchema) }) } },
    handler: ({ c, db }) => c.json({ items: [...db.orders].reverse() }),
  }),
  route({
    method: 'get', path: '/api/orders/{id}', tag: 'Shop', summary: 'Read an order', responses: { 200: { description: 'The order', schema: orderSchema }, 404: 'No such order' },
    handler: ({ c, db, param }) => {
      const order = db.orders.find((o) => String(o.id) === param('id'));
      if (!order) throw notFound(`Order ${param('id')}`);
      return c.json(order);
    },
  }),
  route({
    method: 'post', path: '/api/orders/{id}/cancel', tag: 'Shop', summary: 'Cancel an order', description: 'Puts the items back in stock.', responses: { 200: { description: 'Cancelled', schema: orderSchema }, 404: 'No such order', 409: 'Already cancelled' },
    handler: ({ c, db, param }) => {
      const order = db.orders.find((o) => String(o.id) === param('id'));
      if (!order) throw notFound(`Order ${param('id')}`);
      if (order.status === 'cancelled') throw new Problem(409, 'Already cancelled', 'This order was cancelled before.');
      order.status = 'cancelled';
      for (const item of order.lines) {
        const product = db.products.find((p) => p.id === item.productId);
        if (product) product.stock += item.quantity;
      }
      return c.json(order);
    },
  }),
];

// ---------------------------------------------------------------- Bank

const account = z.object({ id: z.string(), name: z.string(), type: z.enum(['checking', 'savings', 'credit']), balance: z.number(), currency: z.literal('USD') });
const transaction = z.object({ id: z.int(), accountId: z.string(), date: z.string(), description: z.string(), amount: z.number(), balanceAfter: z.number() });

const bankRoutes: Definition[] = [
  route({
    method: 'get', path: '/api/accounts', tag: 'Bank', summary: 'List accounts', responses: { 200: { description: 'The accounts', schema: z.object({ items: z.array(account) }) } },
    handler: ({ c, db }) => c.json({ items: db.accounts }),
  }),
  route({
    method: 'get', path: '/api/accounts/{id}/transactions', tag: 'Bank', summary: 'List an account’s transactions, newest first', query: z.object({ from: isoDate.optional(), to: isoDate.optional() }),
    responses: { 200: { description: 'The transactions', schema: z.object({ items: z.array(transaction) }) }, 404: 'No such account' },
    handler: ({ c, db, query, param }) => {
      if (!db.accounts.some((a) => a.id === param('id'))) throw notFound(`Account ${param('id')}`);
      const items = db.transactions.filter((t) => t.accountId === param('id') && (!query.from || t.date.slice(0, 10) >= query.from) && (!query.to || t.date.slice(0, 10) <= query.to));
      return c.json({ items: items.reverse() });
    },
  }),
  route({
    method: 'post', path: '/api/transfers', tag: 'Bank', summary: 'Move money between accounts', description: 'Checking and savings can’t go below zero. The credit card can go down to -$5,000.',
    body: z.object({
      from: z.string(), to: z.string(),
      amount: z.number().positive('Enter an amount above zero.').max(1_000_000).refine((value) => money(value) === value, 'Use at most two decimal places.'),
      memo: z.string().trim().max(60).default(''),
    }).refine((value) => value.from !== value.to, { path: ['to'], message: 'Choose a different account.' }),
    responses: { 201: { description: 'Moved', schema: z.object({ from: account, to: account, amount: z.number() }) }, 404: 'No such account', 409: 'Not enough money', 422: 'A field is not valid' },
    handler: ({ c, db, body }) => {
      const pick = (id: string) => { const found = db.accounts.find((a) => a.id === id); if (!found) throw notFound(`Account ${id}`); return found; };
      const [from, to] = [pick(body.from), pick(body.to)];
      if (money(from.balance - body.amount) < (from.type === 'credit' ? -5000 : 0)) throw new Problem(409, 'Insufficient funds', `${from.name} does not have enough money for this transfer.`);
      const date = new Date().toISOString();
      const memo = body.memo ? `: ${body.memo}` : '';
      from.balance = money(from.balance - body.amount);
      to.balance = money(to.balance + body.amount);
      pushCapped(db.transactions, { id: db.nextId++, accountId: from.id, date, description: `Transfer to ${to.name}${memo}`, amount: -body.amount, balanceAfter: from.balance }, 500);
      pushCapped(db.transactions, { id: db.nextId++, accountId: to.id, date, description: `Transfer from ${from.name}${memo}`, amount: body.amount, balanceAfter: to.balance }, 500);
      return c.json({ from, to, amount: body.amount }, 201);
    },
  }),
];

// ---------------------------------------------------------------- Bookings

const room = z.object({ id: z.int(), name: z.string(), sleeps: z.int(), pricePerNight: z.number(), features: z.array(z.string()) });
const bookingInput = z.object({ roomId: z.int(), guest: required(80), email: z.email('Enter a valid email address.').max(120), checkIn: isoDate, checkOut: isoDate, guests: z.int().min(1, 'At least one guest.').max(10) });
const booking = bookingInput.extend({ id: z.int(), version: z.int(), createdAt: z.string(), updatedAt: z.string(), total: z.number() });

const nights = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const clashes = (db: State, roomId: number, from: string, to: string, ignore?: number) =>
  db.bookings.some((b) => b.roomId === roomId && b.id !== ignore && b.checkIn < to && from < b.checkOut);

function priceBooking(db: State, input: z.output<typeof bookingInput>, ignore?: number) {
  const chosen = db.rooms.find((r) => r.id === input.roomId);
  const errors = [];
  if (!chosen) errors.push({ field: 'roomId', message: 'Choose a room from the list.' });
  if (nights(input.checkIn, input.checkOut) < 1) errors.push({ field: 'checkOut', message: 'Check-out must be after check-in.' });
  else if (nights(input.checkIn, input.checkOut) > 30) errors.push({ field: 'checkOut', message: 'Stay at most 30 nights.' });
  if (chosen && input.guests > chosen.sleeps) errors.push({ field: 'guests', message: `This room sleeps ${chosen.sleeps}.` });
  if (!chosen || errors.length) throw new Problem(422, 'Validation failed', 'One or more fields are not valid.', errors);
  if (clashes(db, input.roomId, input.checkIn, input.checkOut, ignore)) throw new Problem(409, 'Room not available', `${chosen.name} is already booked for some of those nights.`);
  return money(chosen.pricePerNight * nights(input.checkIn, input.checkOut));
}

const findBooking = (db: State, id: string) => {
  const found = db.bookings.find((b) => String(b.id) === id);
  if (!found) throw notFound(`Booking ${id}`);
  return found;
};

const bookingRoutes: Definition[] = [
  route({
    method: 'get', path: '/api/rooms', tag: 'Bookings', summary: 'List rooms', description: 'Give both dates to see which rooms are free.', query: z.object({ checkIn: isoDate.optional(), checkOut: isoDate.optional() }),
    responses: { 200: { description: 'The rooms', schema: z.object({ items: z.array(room.extend({ available: z.boolean() })) }) } },
    handler: ({ c, db, query }) => c.json({ items: db.rooms.map((r) => ({ ...r, available: !(query.checkIn && query.checkOut && clashes(db, r.id, query.checkIn, query.checkOut)) })) }),
  }),
  route({
    method: 'get', path: '/api/bookings', tag: 'Bookings', summary: 'List bookings', responses: { 200: { description: 'The bookings', schema: z.object({ items: z.array(booking) }) } },
    handler: ({ c, db }) => c.json({ items: db.bookings }),
  }),
  route({
    method: 'post', path: '/api/bookings', tag: 'Bookings', summary: 'Book a room', body: bookingInput,
    responses: { 201: { description: 'Booked', schema: booking }, 409: 'The room is taken', 422: 'A field is not valid' },
    handler: ({ c, db, body }) => {
      if (db.bookings.length >= MAX_ITEMS) throw new Problem(409, 'Sandbox full', `A sandbox holds at most ${MAX_ITEMS} bookings.`);
      const total = priceBooking(db, body);
      const now = new Date().toISOString();
      const created = { ...body, id: db.nextId++, version: 1, createdAt: now, updatedAt: now, total };
      db.bookings.push(created);
      c.header('location', `/api/bookings/${created.id}`);
      return c.json(created, 201);
    },
  }),
  route({
    method: 'get', path: '/api/bookings/{id}', tag: 'Bookings', summary: 'Read a booking', responses: { 200: { description: 'The booking', schema: booking }, 404: 'No such booking' },
    handler: ({ c, db, param }) => c.json(findBooking(db, param('id'))),
  }),
  route({
    method: 'put', path: '/api/bookings/{id}', tag: 'Bookings', summary: 'Change a booking', body: bookingInput,
    responses: { 200: { description: 'The changed booking', schema: booking }, 404: 'No such booking', 409: 'The room is taken', 422: 'A field is not valid' },
    handler: ({ c, db, body, param }) => {
      const found = findBooking(db, param('id'));
      const total = priceBooking(db, body, found.id);
      return c.json(Object.assign(found, body, { total, version: found.version + 1, updatedAt: new Date().toISOString() }));
    },
  }),
  route({
    method: 'delete', path: '/api/bookings/{id}', tag: 'Bookings', summary: 'Cancel a booking', responses: { 204: 'Cancelled', 404: 'No such booking' },
    handler: ({ c, db, param }) => { db.bookings.splice(db.bookings.indexOf(findBooking(db, param('id'))), 1); return c.body(null, 204); },
  }),
];

export const appRoutes = [...shopRoutes, ...bankRoutes, ...bookingRoutes];
