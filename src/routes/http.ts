import { z } from 'zod';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { DEMO_PASSWORD } from '../state.ts';
import { Problem } from '../problem.ts';
import { route, type Ctx, type Definition } from '../registry.ts';

export const API_KEY = 'practice-api-key';
export const CLIENT = { id: 'practice-client', secret: 'practice-client-secret' };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const wholeNumber = (value: string, min: number, max: number, name: string) => {
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < min || number > max) throw new Problem(400, 'Invalid path', `${name} must be a whole number from ${min} to ${max}.`);
  return number;
};

/** Request headers without the ones the hosting platform adds, some of which identify the visitor. */
const visibleHeaders = (c: Ctx) => Object.fromEntries([...c.req.raw.headers].filter(([name]) => !/^(cf-|x-forwarded|x-real-ip|true-client)/.test(name)));

function basicCredentials(c: Ctx) {
  const encoded = c.req.header('authorization')?.match(/^Basic\s+(.+)$/i)?.[1];
  if (!encoded) return undefined;
  try {
    const [user = '', ...rest] = atob(encoded).split(':');
    return { user, password: rest.join(':') };
  } catch {
    return undefined;
  }
}

/** A one-page PDF built by hand, which avoids a library for a single line of text. */
function pdf(message: string) {
  const content = `BT /F1 24 Tf 72 720 Td (${message.replace(/[()\\]/g, '\\$&')}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  return `${file}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
}

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const png = () => Uint8Array.from(atob(PNG), (char) => char.charCodeAt(0));

const FORMATS: Record<string, { type: string; body: () => string | Uint8Array<ArrayBuffer> }> = {
  json: { type: 'application/json', body: () => JSON.stringify({ id: 1, name: 'Canvas Backpack', price: 59.99, tags: ['bags', 'travel'], discontinued: false, supplier: null }) },
  xml: { type: 'application/xml', body: () => '<?xml version="1.0" encoding="UTF-8"?>\n<product id="1"><name>Canvas Backpack</name><price currency="USD">59.99</price><tags><tag>bags</tag><tag>travel</tag></tags></product>' },
  csv: { type: 'text/csv; charset=utf-8', body: () => 'id,name,price\n1,Canvas Backpack,59.99\n2,"Mug, ceramic",14.25\n3,"The ""Weekender""",89.95\n' },
  text: { type: 'text/plain; charset=utf-8', body: () => 'Plain text, with some Unicode: café, 日本語, 👍\n' },
  html: { type: 'text/html; charset=utf-8', body: () => '<!doctype html><html lang="en"><title>Sample</title><h1>Sample page</h1><p id="message">Hello from the API.</p></html>' },
  pdf: { type: 'application/pdf', body: () => pdf('Practice Automation sample PDF') },
  png: { type: 'image/png', body: png },
  'broken-json': { type: 'application/json', body: () => '{"id": 1, "name": "This JSON never clo' },
  empty: { type: 'application/json', body: () => '' },
};

const echoSchema = z.object({ method: z.string(), path: z.string(), query: z.record(z.string(), z.unknown()), headers: z.record(z.string(), z.string()), body: z.string(), json: z.unknown() });

async function echo(c: Ctx) {
  const body = (await c.req.text()).slice(0, 64 * 1024);
  let json: unknown = null;
  try { json = JSON.parse(body); } catch { /* The body is not JSON, which is fine for an echo. */ }
  const query = Object.fromEntries(Object.entries(c.req.queries()).map(([key, values = []]) => [key, values.length === 1 ? values[0] : values]));
  return c.json({ method: c.req.method, path: c.req.path, query, headers: visibleHeaders(c), body, json });
}

const REPORT = { type: 'text/csv; charset=utf-8', text: () => `row,value\n${Array.from({ length: 100 }, (_, i) => `${i + 1},${(i * 37) % 101}`).join('\n')}\n` };
const DOWNLOADS: Record<string, { type: string; body: () => string | Uint8Array<ArrayBuffer> }> = {
  'report.csv': { type: REPORT.type, body: REPORT.text },
  'notes.txt': { type: 'text/plain; charset=utf-8', body: () => 'These notes came from a practice download.\n' },
  'data.json': { type: 'application/json', body: () => JSON.stringify({ downloaded: true, items: [1, 2, 3] }, null, 2) },
  'invoice.pdf': { type: 'application/pdf', body: () => pdf('Invoice 1001 - Total $59.99') },
  'pixel.png': { type: 'image/png', body: png },
};

const SOAP_NS = 'http://practice-automation.example/calculator';
const OPERATIONS: Record<string, (a: number, b: number) => number> = { Add: (a, b) => a + b, Subtract: (a, b) => a - b, Multiply: (a, b) => a * b, Divide: (a, b) => a / b };
const envelope = (body: string) => `<?xml version="1.0" encoding="utf-8"?>\n<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${body}</soap:Body></soap:Envelope>`;
const xml = (body: string, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/xml; charset=utf-8' } });
const fault = (code: string, message: string) => xml(envelope(`<soap:Fault><faultcode>soap:${code}</faultcode><faultstring>${message}</faultstring></soap:Fault>`), 500);

function wsdl(origin: string) {
  const names = Object.keys(OPERATIONS);
  const each = (make: (name: string) => string) => names.map(make).join('');
  return `<?xml version="1.0" encoding="utf-8"?>
<definitions name="Calculator" targetNamespace="${SOAP_NS}" xmlns="http://schemas.xmlsoap.org/wsdl/" xmlns:tns="${SOAP_NS}" xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
<types><xsd:schema targetNamespace="${SOAP_NS}" elementFormDefault="qualified">${each((n) => `<xsd:element name="${n}"><xsd:complexType><xsd:sequence><xsd:element name="a" type="xsd:double"/><xsd:element name="b" type="xsd:double"/></xsd:sequence></xsd:complexType></xsd:element><xsd:element name="${n}Response"><xsd:complexType><xsd:sequence><xsd:element name="result" type="xsd:double"/></xsd:sequence></xsd:complexType></xsd:element>`)}</xsd:schema></types>
${each((n) => `<message name="${n}In"><part name="parameters" element="tns:${n}"/></message><message name="${n}Out"><part name="parameters" element="tns:${n}Response"/></message>`)}
<portType name="CalculatorPort">${each((n) => `<operation name="${n}"><input message="tns:${n}In"/><output message="tns:${n}Out"/></operation>`)}</portType>
<binding name="CalculatorBinding" type="tns:CalculatorPort"><soap:binding transport="http://schemas.xmlsoap.org/soap/http" style="document"/>${each((n) => `<operation name="${n}"><soap:operation soapAction="${SOAP_NS}/${n}"/><input><soap:body use="literal"/></input><output><soap:body use="literal"/></output></operation>`)}</binding>
<service name="Calculator"><port name="CalculatorPort" binding="tns:CalculatorBinding"><soap:address location="${origin}/api/soap/calculator"/></port></service>
</definitions>`;
}

const HTTP = 'HTTP basics';
const FAIL = 'Failure and resilience';
const SCHEMES = 'Authentication schemes';
const FILES = 'Files and formats';

export const httpRoutes: Definition[] = [
  route({
    method: 'get', path: '/api/health', tag: HTTP, summary: 'Check that the API is up', responses: { 200: { description: 'Up', schema: z.object({ status: z.literal('ok'), time: z.string() }) } },
    handler: ({ c }) => c.json({ status: 'ok', time: new Date().toISOString() }),
  }),
  ...(['get', 'post', 'put', 'patch', 'delete'] as const).map((method) => route({
    method, path: '/api/echo', tag: HTTP, summary: `See your ${method.toUpperCase()} request as we received it`, ...(method !== 'get' && { rawBody: '*/*' }),
    responses: { 200: { description: 'Your request', schema: echoSchema } }, handler: ({ c }) => echo(c),
  })),
  route({
    method: 'post', path: '/api/form', tag: HTTP, summary: 'Post an HTML form', description: 'Accepts URL-encoded and multipart forms and returns the text fields.', rawBody: 'application/x-www-form-urlencoded',
    responses: { 200: { description: 'The fields', schema: z.object({ fields: z.record(z.string(), z.unknown()) }) }, 415: 'Not a form' },
    handler: async ({ c }) => {
      if (!/^(application\/x-www-form-urlencoded|multipart\/form-data)/i.test(c.req.header('content-type') ?? '')) throw new Problem(415, 'Unsupported media type', 'Send a form.');
      const form = await c.req.raw.formData();
      const fields = Object.fromEntries([...new Set(form.keys())].map((key) => {
        const values = form.getAll(key).filter((value): value is string => typeof value === 'string');
        return [key, values.length > 1 ? values : values[0]];
      }));
      return c.json({ fields });
    },
  }),
  route({
    method: 'get', path: '/api/status/{code}', tag: HTTP, summary: 'Get any status code', responses: { 200: 'The status you asked for, from 200 to 599', 400: 'Not a status from 200 to 599' },
    handler: ({ param }) => {
      const status = wholeNumber(param('code'), 200, 599, 'The code');
      if ([204, 205, 304].includes(status)) return new Response(null, { status });
      const headers = { 'content-type': 'application/json', ...(status === 401 && { 'www-authenticate': 'Bearer realm="practice"' }) };
      return new Response(JSON.stringify({ status }), { status, headers });
    },
  }),
  route({
    method: 'get', path: '/api/redirect/{count}', tag: HTTP, summary: 'Follow a chain of redirects', description: 'Ends at `/api/echo`.', query: z.object({ status: z.enum(['301', '302', '303', '307', '308']).default('302') }),
    responses: { 302: 'The next step', 400: 'The count is not from 1 to 10' },
    handler: ({ query, param }) => {
      const count = wholeNumber(param('count'), 1, 10, 'The count');
      const location = count === 1 ? '/api/echo' : `/api/redirect/${count - 1}?status=${query.status}`;
      return new Response(null, { status: Number(query.status), headers: { location } });
    },
  }),
  route({
    method: 'get', path: '/api/cookies', tag: HTTP, summary: 'See the cookies you sent', responses: { 200: { description: 'The cookies', schema: z.object({ cookies: z.record(z.string(), z.string()) }) } },
    handler: ({ c }) => c.json({ cookies: getCookie(c) }),
  }),
  route({
    method: 'post', path: '/api/cookies', tag: HTTP, summary: 'Set a cookie', body: z.object({ name: z.string().regex(/^[\w-]{1,40}$/, 'Use letters, digits, dashes and underscores.'), value: z.string().max(200), maxAge: z.int().min(0).max(86400).default(3600), httpOnly: z.boolean().default(false) }),
    responses: { 204: 'Set', 422: 'A field is not valid' },
    handler: ({ c, body }) => { setCookie(c, body.name, body.value, { path: '/', sameSite: 'Lax', maxAge: body.maxAge, httpOnly: body.httpOnly, secure: new URL(c.req.url).protocol === 'https:' }); return c.body(null, 204); },
  }),
  route({
    method: 'delete', path: '/api/cookies/{name}', tag: HTTP, summary: 'Clear a cookie', responses: { 204: 'Cleared', 400: 'The name is not valid' },
    handler: ({ c, param }) => {
      if (!/^[\w-]{1,40}$/.test(param('name'))) throw new Problem(400, 'Invalid path', 'The cookie name is not valid.');
      deleteCookie(c, param('name'), { path: '/' });
      return c.body(null, 204);
    },
  }),
  route({
    method: 'get', path: '/api/cached', tag: HTTP, summary: 'Practise caching', description: 'Sends `ETag`, `Last-Modified` and `Cache-Control`.', headers: { 'If-None-Match': 'The last ETag', 'If-Modified-Since': 'The last Last-Modified date' },
    responses: { 200: 'The full content', 304: 'Not modified' },
    handler: ({ c }) => {
      const headers = { etag: '"practice-1"', 'last-modified': 'Thu, 01 Jan 2026 00:00:00 GMT', 'cache-control': 'private, max-age=60' };
      const match = c.req.header('if-none-match');
      const since = Date.parse(c.req.header('if-modified-since') ?? '');
      const fresh = match ? match === headers.etag : since >= Date.parse(headers['last-modified']);
      return fresh ? new Response(null, { status: 304, headers }) : c.json({ message: 'This content never changes.' }, 200, headers);
    },
  }),

  route({
    method: 'get', path: '/api/delay/{ms}', tag: FAIL, summary: 'Answer slowly', responses: { 200: { description: 'After the wait', schema: z.object({ delayedMs: z.int() }) }, 400: 'Not from 0 to 10000' },
    handler: async ({ c, param }) => {
      const ms = wholeNumber(param('ms'), 0, 10_000, 'The delay');
      await sleep(ms);
      return c.json({ delayedMs: ms });
    },
  }),
  route({
    method: 'get', path: '/api/unstable', tag: FAIL, summary: 'Fail at random', query: z.object({ rate: z.coerce.number().min(0).max(1).default(0.5).describe('Share of calls that fail, from 0 to 1') }),
    responses: { 200: 'It worked', 500: 'It failed' },
    handler: ({ c, query }) => { if (Math.random() < query.rate) throw new Problem(500, 'Random failure', 'This call was unlucky.'); return c.json({ ok: true }); },
  }),

  route({
    method: 'get', path: '/api/schemes/basic', tag: SCHEMES, summary: 'Use HTTP Basic', description: `The username is \`standard\` and the password is \`${DEMO_PASSWORD}\`.`, auth: 'basic', responses: { 200: 'Let in', 401: 'Wrong or missing credentials' },
    handler: ({ c }) => {
      const given = basicCredentials(c);
      if (given?.user !== 'standard' || given.password !== DEMO_PASSWORD) throw new Problem(401, 'Unauthorized', 'Send the practice username and password.', undefined, { 'www-authenticate': 'Basic realm="practice", charset="UTF-8"' });
      return c.json({ authenticated: true, user: given.user });
    },
  }),
  route({
    method: 'get', path: '/api/schemes/api-key', tag: SCHEMES, summary: 'Use an API key', description: `Send \`X-Api-Key: ${API_KEY}\`.`, auth: 'apiKey', responses: { 200: 'Let in', 401: 'No key', 403: 'Wrong key' },
    handler: ({ c }) => {
      const key = c.req.header('x-api-key');
      if (!key) throw new Problem(401, 'Unauthorized', 'Send your key in the X-Api-Key header.');
      if (key !== API_KEY) throw new Problem(403, 'Forbidden', 'This API key is not valid.');
      return c.json({ authenticated: true });
    },
  }),
  route({
    method: 'post', path: '/api/schemes/oauth/token', tag: SCHEMES, summary: 'Get an OAuth 2.0 client credentials token', rawBody: 'application/x-www-form-urlencoded', auth: 'basic',
    description: `Send \`grant_type=client_credentials\` as a form. The client is \`${CLIENT.id}\` with the secret \`${CLIENT.secret}\`, sent with Basic or in the form. Use the token at \`/api/schemes/oauth/resource\`.`,
    responses: { 200: { description: 'The token', schema: z.object({ access_token: z.string(), token_type: z.literal('Bearer'), expires_in: z.int() }) }, 400: 'Unsupported grant type', 401: 'Unknown client' },
    handler: async ({ c }) => {
      const form = new URLSearchParams(await c.req.text());
      const basic = basicCredentials(c);
      const id = basic?.user ?? form.get('client_id');
      const secret = basic?.password ?? form.get('client_secret');
      if (id !== CLIENT.id || secret !== CLIENT.secret) return c.json({ error: 'invalid_client' }, 401);
      if (form.get('grant_type') !== 'client_credentials') return c.json({ error: 'unsupported_grant_type' }, 400);
      return c.json({ access_token: `practice-${btoa(String(Date.now() + 300_000))}`, token_type: 'Bearer', expires_in: 300 }, 200, { 'cache-control': 'no-store' });
    },
  }),
  route({
    method: 'get', path: '/api/schemes/oauth/resource', tag: SCHEMES, summary: 'Use the OAuth 2.0 token', auth: 'bearer', responses: { 200: 'Let in', 401: 'Missing, wrong or expired token' },
    handler: ({ c }) => {
      const encoded = c.req.header('authorization')?.match(/^Bearer practice-([A-Za-z0-9+/=]+)$/)?.[1];
      let expires = 0;
      try { expires = Number(atob(encoded ?? '')); } catch { /* Not a token we made. */ }
      if (!(expires > Date.now())) throw new Problem(401, 'Unauthorized', 'The token is missing, not valid, or expired.', undefined, { 'www-authenticate': 'Bearer error="invalid_token"' });
      return c.json({ authenticated: true });
    },
  }),

  route({
    method: 'get', path: '/api/formats/{format}', tag: FILES, summary: 'Get a sample in a given format', description: `One of: ${Object.keys(FORMATS).map((f) => `\`${f}\``).join(', ')}.`, responses: { 200: 'The sample', 404: 'No such format' },
    handler: ({ param }) => {
      const format = Object.hasOwn(FORMATS, param('format')) ? FORMATS[param('format')] : undefined;
      if (!format) throw new Problem(404, 'Not found', `Choose one of: ${Object.keys(FORMATS).join(', ')}.`);
      return new Response(format.body(), { headers: { 'content-type': format.type } });
    },
  }),
  route({
    method: 'get', path: '/api/negotiate', tag: FILES, summary: 'Choose a format with the Accept header', headers: { Accept: '`application/json`, `application/xml` or `text/csv`' }, responses: { 200: 'The format you asked for', 406: 'We can’t make that format' },
    handler: ({ c }) => {
      const accept = c.req.header('accept') ?? '*/*';
      const name = /\*\/\*|application\/(json|\*)/.test(accept) ? 'json' : /application\/xml/.test(accept) ? 'xml' : /text\/(csv|\*)/.test(accept) ? 'csv' : undefined;
      if (!name) throw new Problem(406, 'Not acceptable', 'Ask for application/json, application/xml or text/csv.');
      return new Response(FORMATS[name]!.body(), { headers: { 'content-type': FORMATS[name]!.type, vary: 'Accept' } });
    },
  }),
  route({
    method: 'get', path: '/api/downloads/{file}', tag: FILES, summary: 'Download a file', description: `One of: ${Object.keys(DOWNLOADS).map((f) => `\`${f}\``).join(', ')}. Supports a single \`Range\`.`, headers: { Range: 'For example `bytes=0-99`' },
    responses: { 200: 'The file', 206: 'The part you asked for', 404: 'No such file', 416: 'The range is outside the file' },
    handler: ({ c, param }) => {
      const file = Object.hasOwn(DOWNLOADS, param('file')) ? DOWNLOADS[param('file')] : undefined;
      if (!file) throw new Problem(404, 'Not found', `Choose one of: ${Object.keys(DOWNLOADS).join(', ')}.`);
      const raw = file.body();
      const bytes = typeof raw === 'string' ? new TextEncoder().encode(raw) : raw;
      const headers = { 'content-type': file.type, 'content-disposition': `attachment; filename="${param('file')}"`, 'accept-ranges': 'bytes' };
      const range = c.req.header('range')?.match(/^bytes=(\d*)-(\d*)$/);
      if (!range || (!range[1] && !range[2])) return new Response(bytes, { headers });
      const start = range[1] ? Number(range[1]) : Math.max(0, bytes.length - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), bytes.length - 1) : bytes.length - 1;
      if (start > end) throw new Problem(416, 'Range not satisfiable', `The file has ${bytes.length} bytes.`, undefined, { 'content-range': `bytes */${bytes.length}` });
      return new Response(bytes.slice(start, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${bytes.length}` } });
    },
  }),
  route({
    method: 'post', path: '/api/uploads', tag: FILES, summary: 'Upload files', description: 'Send up to 5 files of 1 MB each as `file` in a multipart form. We read them, describe them and throw them away. Nothing is stored.', rawBody: 'multipart/form-data',
    responses: { 201: { description: 'What we received', schema: z.object({ files: z.array(z.object({ name: z.string(), type: z.string(), size: z.int(), sha256: z.string() })) }) }, 400: 'Malformed multipart form', 413: 'Too large', 415: 'Not a multipart form', 422: 'No file, or too many' },
    handler: async ({ c }) => {
      if (!/^multipart\/form-data/i.test(c.req.header('content-type') ?? '')) throw new Problem(415, 'Unsupported media type', 'Send a multipart form.');
      if (Number(c.req.header('content-length') ?? 0) > 5.5 * 1024 * 1024) throw new Problem(413, 'Content too large', 'Send at most 5 files of 1 MB each.');
      let form: FormData;
      try {
        form = await c.req.raw.formData();
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        throw new Problem(400, 'Malformed multipart form', 'The multipart form could not be read.');
      }
      const files = form.getAll('file').filter((value) => typeof value !== 'string') as unknown as File[];
      if (files.length === 0 || files.length > 5) throw new Problem(422, 'Validation failed', files.length ? 'Send at most 5 files.' : 'Choose a file.', [{ field: 'file', message: files.length ? 'Send at most 5 files.' : 'Choose a file.' }]);
      if (files.some((file) => file.size > 1024 * 1024)) throw new Problem(413, 'Content too large', 'Each file can be at most 1 MB.');
      const described = await Promise.all(files.map(async (file) => {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
        return { name: file.name, type: file.type || 'application/octet-stream', size: file.size, sha256: [...digest].map((b) => b.toString(16).padStart(2, '0')).join('') };
      }));
      return c.json({ files: described }, 201);
    },
  }),

  route({
    method: 'get', path: '/api/stream', tag: 'Streaming', summary: 'Read newline-delimited JSON as it arrives', query: z.object({ count: z.coerce.number().int().min(1).max(20).default(5), intervalMs: z.coerce.number().int().min(0).max(1000).default(200) }),
    responses: { 200: { description: 'One JSON object on each line', type: 'application/x-ndjson' } },
    handler: ({ query }) => streamOf('application/x-ndjson', query.count, query.intervalMs, (i) => `${JSON.stringify({ sequence: i, last: i === query.count })}\n`),
  }),
  route({
    method: 'get', path: '/api/events', tag: 'Streaming', summary: 'Listen to server-sent events', description: 'Sends `tick` events, then one `done` event.', query: z.object({ count: z.coerce.number().int().min(1).max(20).default(5), intervalMs: z.coerce.number().int().min(0).max(2000).default(500) }),
    responses: { 200: { description: 'The events', type: 'text/event-stream' } },
    handler: ({ query }) => streamOf('text/event-stream', query.count + 1, query.intervalMs, (i) => i > query.count ? 'event: done\ndata: {}\n\n' : `id: ${i}\nevent: tick\ndata: ${JSON.stringify({ sequence: i, price: 100 + ((i * 7) % 13) })}\n\n`),
  }),
  route({
    method: 'get', path: '/api/ws', tag: 'Streaming', summary: 'Open a WebSocket', description: 'Greets you, then answers each message. `ping` gets `pong`, `close` closes with code 4000, and anything else is echoed.',
    responses: { 101: 'Switched to WebSocket', 426: 'Not a WebSocket request' },
    handler: ({ c }) => {
      if (c.req.header('upgrade')?.toLowerCase() !== 'websocket') throw new Problem(426, 'Upgrade required', 'Connect with a WebSocket client.', undefined, { upgrade: 'websocket' });
      const { 0: client, 1: server } = new WebSocketPair();
      server.accept();
      const send = (type: string, text: string) => server.send(JSON.stringify({ type, text }));
      server.addEventListener('message', ({ data }) => {
        const text = typeof data === 'string' ? data.slice(0, 1000) : '[binary]';
        if (text === 'ping') send('pong', 'pong');
        else if (text === 'close') server.close(4000, 'You asked to close');
        else send('echo', text);
      });
      send('welcome', 'Connected to the practice socket.');
      return new Response(null, { status: 101, webSocket: client });
    },
  }),

  route({
    method: 'get', path: '/api/soap/calculator', tag: 'GraphQL and SOAP', summary: 'Read the calculator’s WSDL', responses: { 200: { description: 'The WSDL', type: 'text/xml' } }, handler: ({ c }) => xml(wsdl(new URL(c.req.url).origin)),
  }),
  route({
    method: 'post', path: '/api/soap/calculator', tag: 'GraphQL and SOAP', summary: 'Call the SOAP calculator', description: `SOAP 1.1 with the operations ${Object.keys(OPERATIONS).join(', ')}, each taking \`a\` and \`b\`. Dividing by zero returns a fault.`, rawBody: 'text/xml',
    responses: { 200: { description: 'The result', type: 'text/xml' }, 500: 'A SOAP fault' },
    handler: async ({ c }) => {
      const text = (await c.req.text()).slice(0, 10_000);
      const operation = text.match(/<(?:\w+:)?Body[^>]*>\s*<(?:\w+:)?(\w+)/)?.[1] ?? '';
      const calculate = Object.hasOwn(OPERATIONS, operation) ? OPERATIONS[operation] : undefined;
      if (!calculate) return fault('Client', 'Unknown operation.');
      const argument = (name: string) => { const value = text.match(new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?>([^<]+)<`))?.[1]?.trim(); return value ? Number(value) : NaN; };
      const [a, b] = [argument('a'), argument('b')];
      if (!Number.isFinite(a) || !Number.isFinite(b)) return fault('Client', 'Both a and b must be numbers.');
      if (operation === 'Divide' && b === 0) return fault('Client', 'Cannot divide by zero.');
      return xml(envelope(`<${operation}Response xmlns="${SOAP_NS}"><result>${calculate(a, b)}</result></${operation}Response>`));
    },
  }),
];

function streamOf(type: string, count: number, intervalMs: number, chunk: (sequence: number) => string) {
  const encoder = new TextEncoder();
  let sequence = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (sequence > 0) await sleep(intervalMs);
      sequence++;
      controller.enqueue(encoder.encode(chunk(sequence)));
      if (sequence >= count) controller.close();
    },
  });
  return new Response(body, { headers: { 'content-type': type, 'cache-control': 'no-store' } });
}
