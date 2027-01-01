import { expect, test, totp } from './fixtures';

const PASSWORD = 'Practice123!';
const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

test('every documented route exists and every GET without parameters works', async ({ api }) => {
  const document = await (await api.get('/openapi.json')).json();
  expect(document.openapi).toBe('3.1.0');
  for (const [path, methods] of Object.entries<any>(document.paths)) {
    if (!methods.get || path.includes('{')) continue;
    const { status } = await api.get(path).then((r) => ({ status: r.status() }));
    const expected = /auth\/(me|admin)|schemes/.test(path) ? [401] : path.endsWith('/ws') ? [426] : path.endsWith('/unstable') ? [200, 500] : [200];
    expect(expected, path).toContain(status);
  }
});

test('lists page, filter, sort and link', async ({ api }) => {
  const reply = await api.get('/api/employees?limit=10&page=2&sort=salary&order=desc&department=Sales');
  const body = await reply.json();
  expect(body.items.every((item: any) => item.department === 'Sales')).toBe(true);
  const salaries = body.items.map((item: any) => item.salary);
  expect(salaries).toEqual([...salaries].sort((a, b) => b - a));
  expect(reply.headers()['x-total-count']).toBe(String(body.total));
  expect(reply.headers().link).toContain('rel="prev"');
  expect((await api.get('/api/employees?limit=0')).status()).toBe(400);
});

test('an item can be created, read, changed and deleted', async ({ api }) => {
  const created = await api.post('/api/todos', { data: { title: 'New', dueDate: '2026-05-01', priority: 'high' } });
  expect(created.status()).toBe(201);
  const url = created.headers().location!;
  const etag = created.headers().etag!;
  expect((await api.get(url, { headers: { 'if-none-match': etag } })).status()).toBe(304);

  const patched = await api.patch(url, { data: { status: 'done' }, headers: { 'if-match': etag } });
  // A PATCH must leave out-of-scope fields alone, defaults included.
  expect(await patched.json()).toMatchObject({ title: 'New', status: 'done', priority: 'high', dueDate: '2026-05-01', version: 2 });
  expect((await api.patch(url, { data: { status: 'todo' }, headers: { 'if-match': etag } })).status()).toBe(412);
  expect(await (await api.put(url, { data: { title: 'Replaced' } })).json()).toMatchObject({ title: 'Replaced', status: 'todo', dueDate: null });
  expect((await api.delete(url)).status()).toBe(204);
  expect((await api.get(url)).status()).toBe(404);
});

test('mistakes get clear errors', async ({ api }) => {
  const invalid = await api.post('/api/todos', { data: { title: '' } });
  expect(invalid.status()).toBe(422);
  expect(invalid.headers()['content-type']).toContain('application/problem+json');
  expect((await invalid.json()).errors).toEqual([{ field: 'title', message: 'Required.' }]);
  expect((await api.post('/api/todos', { data: Buffer.from('{oops'), headers: { 'content-type': 'application/json' } })).status()).toBe(400);
  expect((await api.post('/api/todos', { form: { title: 'x' } })).status()).toBe(415);
  const wrongMethod = await api.delete('/api/todos');
  expect(wrongMethod.status()).toBe(405);
  expect(wrongMethod.headers().allow).toBe('GET, POST, HEAD, OPTIONS');
  expect((await api.get('/api/nothing')).status()).toBe(404);
  expect((await api.get('/api/sandbox', { headers: { 'x-sandbox-id': 'not valid!' } })).status()).toBe(400);
  expect((await api.head('/api/todos')).status()).toBe(200);
});

test('sandboxes are separate and can be reset', async ({ api, sandbox }) => {
  await api.delete('/api/todos/1');
  expect((await api.get('/api/todos/1')).status()).toBe(404);
  expect((await api.get('/api/todos/1', { headers: { 'x-sandbox-id': `${sandbox}-other` } })).status()).toBe(200);
  await api.post('/api/sandbox/reset');
  expect((await api.get('/api/todos/1')).status()).toBe(200);
});

test('tokens guard products by role, expire and can be revoked', async ({ api }) => {
  const login = async (username: string, extra = {}) => (await (await api.post('/api/auth/login', { data: { username, password: PASSWORD, ...extra } })).json());
  const product = { name: 'Test', category: 'Home', price: 5 };
  // The login reply sets a session cookie, so ask without one.
  expect((await api.post('/api/products', { data: product })).status()).toBe(401);
  const viewer = await login('viewer');
  expect((await api.post('/api/products', { data: product, headers: bearer(viewer.accessToken) })).status()).toBe(403);
  const admin = await login('admin');
  expect((await api.post('/api/products', { data: product, headers: bearer(admin.accessToken) })).status()).toBe(201);
  expect((await api.get('/api/auth/me', { headers: bearer(`${admin.accessToken}x`) })).status()).toBe(401);

  const renewed = await api.post('/api/auth/refresh', { data: { refreshToken: admin.refreshToken } });
  expect(renewed.status()).toBe(200);
  expect((await api.post('/api/auth/refresh', { data: { refreshToken: admin.refreshToken } })).status()).toBe(401);
  expect((await api.post('/api/auth/logout', { headers: bearer(admin.accessToken) })).status()).toBe(204);
  expect((await api.get('/api/auth/me', { headers: bearer(admin.accessToken) })).status()).toBe(401);

  const short = await login('standard', { expiresIn: 1 });
  await expect.poll(async () => (await (await api.get('/api/auth/me', { headers: bearer(short.accessToken) })).json()).detail).toBe('The token has expired.');
});

test('five wrong passwords lock a user', async ({ api }) => {
  const attempt = (password: string) => api.post('/api/auth/login', { data: { username: 'standard', password } }).then((r) => r.status());
  for (let i = 0; i < 5; i++) expect(await attempt('wrong')).toBe(401);
  expect(await attempt(PASSWORD)).toBe(423);
});

test('carts add up and orders are idempotent', async ({ api }) => {
  await api.post('/api/cart/items', { data: { productId: 11, quantity: 2 } });
  const cart = await (await api.post('/api/cart/coupon', { data: { code: 'save10' } })).json();
  expect(cart).toMatchObject({ subtotal: 28.5, discount: 2.85, shipping: 7.5, tax: 2.05, total: 35.2 });
  expect((await api.post('/api/cart/items', { data: { productId: 24, quantity: 2 } })).status()).toBe(409);

  const customer = { name: 'Ada', email: 'ada@example.com', address: '1 Road', city: 'Lima', postcode: '1', country: 'Peru' };
  const order = (number: string, key = 'k1', name = 'Ada') => api.post('/api/orders', { data: { customer: { ...customer, name }, card: { number, expiry: '12/40', cvc: '123' } }, headers: { 'idempotency-key': key } });
  expect((await order('4000 0000 0000 0002')).status()).toBe(402);
  const first = await order('4242 4242 4242 4242');
  expect(first.status()).toBe(201);
  const again = await order('4242 4242 4242 4242');
  expect(again.status()).toBe(200);
  expect((await again.json()).id).toBe((await first.json()).id);
  expect((await order('4242424242424242', 'k1', 'Someone else')).status()).toBe(409);
  expect((await order('4111111111111111', 'k2')).status()).toBe(422);
  expect((await (await api.get('/api/products/11')).json()).stock).toBe(198);
  await api.post(`/api/orders/${(await first.json()).id}/cancel`);
  expect((await (await api.get('/api/products/11')).json()).stock).toBe(200);
});

test('bookings refuse overlaps but allow back-to-back stays', async ({ api }) => {
  const book = (checkIn: string, checkOut: string, guests = 2) => api.post('/api/bookings', { data: { roomId: 2, guest: 'B', email: 'b@example.com', checkIn, checkOut, guests } }).then((r) => r.status());
  expect(await book('2030-06-13', '2030-06-15')).toBe(409);
  expect(await book('2030-06-14', '2030-06-15')).toBe(201);
  expect(await book('2030-07-02', '2030-07-01')).toBe(422);
  expect(await book('2030-07-01', '2030-07-02', 3)).toBe(422);
});

test('failures, limits and jobs behave as described', async ({ api }) => {
  const statuses = async (path: string, times: number) => { const all = []; for (let i = 0; i < times; i++) all.push((await api.get(path)).status()); return all; };
  expect(await statuses('/api/flaky/a?failures=2', 4)).toEqual([503, 503, 200, 503]);
  expect(await statuses('/api/rate-limited?limit=2&windowSeconds=60', 3)).toEqual([200, 200, 429]);
  expect(await statuses('/api/status/418', 1)).toEqual([418]);
  expect(await statuses('/api/status/204', 1)).toEqual([204]);
  expect(await statuses('/api/status/99', 1)).toEqual([400]);
  const job = await api.post('/api/jobs', { data: { durationMs: 300, outcome: 'failed' } });
  expect(job.status()).toBe(202);
  await expect.poll(async () => (await (await api.get(job.headers().location!)).json()).status).toBe('failed');
});

test('webhook bins keep what they receive', async ({ api }) => {
  await api.post('/api/webhooks/orders?source=test', { data: { event: 'paid' }, headers: { authorization: 'Bearer secret' } });
  const { items } = await (await api.get('/api/webhooks/orders')).json();
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ body: '{"event":"paid"}', query: { source: 'test' } });
  expect(items[0].headers).not.toHaveProperty('authorization');
});

test('authentication schemes let the right people in', async ({ api }) => {
  const basic = (value: string) => ({ authorization: `Basic ${Buffer.from(value).toString('base64')}` });
  expect((await api.get('/api/schemes/basic', { headers: basic(`standard:${PASSWORD}`) })).status()).toBe(200);
  expect((await api.get('/api/schemes/basic', { headers: basic('standard:no') })).status()).toBe(401);
  expect((await api.get('/api/schemes/api-key', { headers: { 'x-api-key': 'nope' } })).status()).toBe(403);
  expect((await api.get('/api/schemes/api-key', { headers: { 'x-api-key': 'practice-api-key' } })).status()).toBe(200);
  const token = await (await api.post('/api/schemes/oauth/token', { headers: basic('practice-client:practice-client-secret'), form: { grant_type: 'client_credentials' } })).json();
  expect((await api.get('/api/schemes/oauth/resource', { headers: bearer(token.access_token) })).status()).toBe(200);
  expect((await api.get('/api/schemes/oauth/resource', { headers: bearer('practice-zzz') })).status()).toBe(401);
});

test('files download in full or in part, and uploads are described', async ({ api }) => {
  const report = await api.get('/api/downloads/report.csv');
  expect(report.headers()['content-disposition']).toContain('report.csv');
  expect((await report.text()).trim().split('\n')).toHaveLength(101);
  const part = await api.get('/api/downloads/notes.txt', { headers: { range: 'bytes=0-4' } });
  expect(part.status()).toBe(206);
  expect(await part.text()).toBe('These');
  expect((await (await api.get('/api/downloads/invoice.pdf')).body()).subarray(0, 5).toString()).toBe('%PDF-');
  const upload = await api.post('/api/uploads', { multipart: { file: { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') } } });
  expect((await upload.json()).files).toEqual([{ name: 'a.txt', type: 'text/plain', size: 5, sha256: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824' }]);
  expect((await api.get('/api/negotiate', { headers: { accept: 'image/png' } })).status()).toBe(406);
});

test('malformed multipart uploads are rejected as client errors', async ({ api }) => {
  const reply = await api.post('/api/uploads', {
    data: 'not a multipart body',
    headers: { 'content-type': 'multipart/form-data' },
  });
  expect(reply.status()).toBe(400);
  expect(reply.headers()['content-type']).toContain('application/problem+json');
  expect((await reply.json()).title).toBe('Malformed multipart form');
});

test('GraphQL reads, writes and reports errors', async ({ api }) => {
  const run = async (query: string, variables = {}) => (await api.post('/api/graphql', { data: { query, variables } })).json();
  expect((await run('{ products(category: "Bags", first: 2) { name } }')).data.products).toHaveLength(2);
  const { data } = await run('mutation ($input: NewTodo!) { addTodo(input: $input) { id status } }', { input: { title: 'From GraphQL' } });
  expect((await (await api.get(`/api/todos/${data.addTodo.id}`)).json()).title).toBe('From GraphQL');
  expect((await run('mutation { setTodoStatus(id: 9999, status: done) { id } }')).errors[0].extensions.code).toBe('NOT_FOUND');
  expect((await run('{ __schema { queryType { name } } }')).data.__schema.queryType.name).toBe('Query');
});

test('the SOAP calculator answers and faults', async ({ api }) => {
  const call = async (operation: string, a: number, b: number) => {
    const reply = await api.post('/api/soap/calculator', { headers: { 'content-type': 'text/xml' }, data: `<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body><${operation} xmlns="x"><a>${a}</a><b>${b}</b></${operation}></s:Body></s:Envelope>` });
    return `${reply.status()} ${await reply.text()}`;
  };
  expect(await call('Multiply', 6, 7)).toMatch(/^200 [\s\S]*<result>42<\/result>/);
  expect(await call('Divide', 1, 0)).toMatch(/^500 [\s\S]*Cannot divide by zero/);
});

test('streams arrive in order', async ({ api }) => {
  expect((await (await api.get('/api/stream?count=3&intervalMs=10')).text()).trim().split('\n').map((l) => JSON.parse(l).sequence)).toEqual([1, 2, 3]);
  const events = await (await api.get('/api/events?count=2&intervalMs=10')).text();
  expect(events.match(/^event: (\w+)/gm)).toEqual(['event: tick', 'event: tick', 'event: done']);
});

test('the two-factor user needs a valid code', async ({ api }) => {
  const { challenge } = await (await api.post('/api/auth/login', { data: { username: 'twofactor', password: PASSWORD } })).json();
  const finish = (code: string) => api.post('/api/auth/mfa', { data: { challenge, code } }).then((r) => r.status());
  const right = totp('JBSWY3DPEHPK3PXP');
  expect(await finish(right === '000000' ? '000001' : '000000')).toBe(401);
  expect(await finish(right)).toBe(200);
});

test('one address can’t flood the API', async ({ baseURL }) => {
  // The live site must not be flooded, and Cloudflare sets the address of a visitor itself.
  test.skip(!/\/\/(localhost|127\.0\.0\.1)\b/.test(baseURL!), 'Only on this computer');
  const ask = (address: string) => fetch(`${baseURL}/api/health`, { headers: { 'cf-connecting-ip': address } });
  const run = `flood-${Date.now()}`;
  let refused: Response | undefined;
  // A minute can end halfway, so there is room for two of them.
  for (let sent = 0; sent < 3100 && !refused; sent += 50) {
    refused = (await Promise.all(Array.from({ length: 50 }, () => ask(run)))).find(({ status }) => status === 429);
  }
  expect(refused?.headers.get('retry-after')).toBe('60');
  expect(refused?.headers.get('access-control-allow-origin')).toBe('*');
  expect(await refused!.json()).toMatchObject({ status: 429, title: 'Too many requests' });
  expect((await ask(`${run}-other`)).status).toBe(200);
});
