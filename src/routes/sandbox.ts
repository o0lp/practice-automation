import { z } from 'zod';
import { Problem, notFound } from '../problem.ts';
import { route, type Definition } from '../registry.ts';
import { pushCapped, seed, type Job, type State } from '../state.ts';

/** Counters that only need to live as long as the sandbox stays in memory. */
const counters = new WeakMap<State, { flaky: Map<string, number>; windows: Map<string, { startedAt: number; used: number }> }>();
function countersFor(db: State) {
  let found = counters.get(db);
  if (!found) counters.set(db, (found = { flaky: new Map(), windows: new Map() }));
  return found;
}

const sandboxSchema = z.object({ id: z.string(), createdAt: z.string(), counts: z.record(z.string(), z.int()) });

function describe(id: string, db: State) {
  const { products, employees, todos, bookings, users, orders, mail } = db;
  const counts = Object.fromEntries(Object.entries({ products, employees, todos, bookings, users, orders, mail }).map(([name, list]) => [name, list.length]));
  return { id, createdAt: db.createdAt, counts };
}

const sandboxId = (header: string | undefined) => header ?? 'shared';

const jobSchema = z.object({ id: z.string(), status: z.enum(['queued', 'running', 'succeeded', 'failed']), progress: z.int(), result: z.string().nullable() });

function viewJob(job: Job, now = Date.now()) {
  const progress = Math.min(100, Math.floor(((now - job.createdAt) / job.durationMs) * 100));
  const status = progress >= 100 ? job.outcome : progress < 10 ? 'queued' : 'running';
  return { id: job.id, status, progress, result: status === 'succeeded' ? 'Report ready' : status === 'failed' ? 'The report could not be created.' : null };
}

const hookSchema = z.object({ id: z.int(), bin: z.string(), receivedAt: z.string(), method: z.string(), query: z.record(z.string(), z.string()), headers: z.record(z.string(), z.string()), body: z.string() });

export const sandboxRoutes: Definition[] = [
  route({
    method: 'get', path: '/api/sandbox', tag: 'Sandbox', summary: 'See your sandbox',
    description: 'Every id you send in `X-Sandbox-Id` gets its own private copy of the data, so parallel tests never collide. Without one you share a public sandbox. Data is deleted 24 hours after the first change, or after one hour in the shared sandbox.',
    responses: { 200: { description: 'The sandbox', schema: sandboxSchema } },
    handler: ({ c, db }) => c.json(describe(sandboxId(c.req.header('x-sandbox-id')), db)),
  }),
  route({
    method: 'post', path: '/api/sandbox/reset', tag: 'Sandbox', summary: 'Put the data back to how it started', responses: { 200: { description: 'The fresh sandbox', schema: sandboxSchema } },
    handler: ({ c, db }) => {
      Object.assign(db, seed());
      counters.delete(db);
      return c.json(describe(sandboxId(c.req.header('x-sandbox-id')), db));
    },
  }),
  route({
    method: 'post', path: '/api/jobs', tag: 'Asynchronous work', summary: 'Start a slow job', description: 'Answers 202 straight away. Poll the URL in `Location` until the status is `succeeded` or `failed`.',
    body: z.object({ durationMs: z.int().min(100).max(60_000).default(3000), outcome: z.enum(['succeeded', 'failed']).default('succeeded') }),
    responses: { 202: { description: 'Accepted', schema: jobSchema } },
    handler: ({ c, db, body }) => {
      const job: Job = { id: crypto.randomUUID(), createdAt: Date.now(), ...body };
      pushCapped(db.jobs, job, 50);
      c.header('location', `/api/jobs/${job.id}`);
      c.header('retry-after', '1');
      return c.json(viewJob(job), 202);
    },
  }),
  route({
    method: 'get', path: '/api/jobs/{id}', tag: 'Asynchronous work', summary: 'Check on a job', responses: { 200: { description: 'The job', schema: jobSchema }, 404: 'No such job' },
    handler: ({ c, db, param }) => {
      const job = db.jobs.find((j) => j.id === param('id'));
      if (!job) throw notFound('That job');
      return c.json(viewJob(job));
    },
  }),
  route({
    method: 'post', path: '/api/webhooks/{bin}', tag: 'Asynchronous work', summary: 'Send a webhook to a bin', description: 'Point any webhook here, then read back what arrived. A bin keeps the first 4 KB of each body, and a sandbox keeps the last 50 requests.', rawBody: '*/*',
    responses: { 202: 'Stored' },
    handler: async ({ c, db, param }) => {
      const headers = Object.fromEntries([...c.req.raw.headers].filter(([name]) => !/^(cf-|x-forwarded|x-real-ip|true-client|cookie$|authorization$)/.test(name)).map(([name, value]) => [name, value.slice(0, 500)]));
      const query = Object.fromEntries(Object.entries(c.req.query()).slice(0, 20).map(([k, v = '']) => [k.slice(0, 100), v.slice(0, 500)]));
      const hook = { id: db.nextId++, bin: param('bin').slice(0, 60), receivedAt: new Date().toISOString(), method: c.req.method, query, headers, body: (await c.req.text()).slice(0, 4096) };
      pushCapped(db.hooks, hook, 50);
      return c.json({ id: hook.id }, 202);
    },
  }),
  route({
    method: 'get', path: '/api/webhooks/{bin}', tag: 'Asynchronous work', summary: 'Read what a bin received, newest first', responses: { 200: { description: 'The requests', schema: z.object({ items: z.array(hookSchema) }) } },
    handler: ({ c, db, param }) => c.json({ items: db.hooks.filter((h) => h.bin === param('bin')).reverse() }),
  }),
  route({
    method: 'delete', path: '/api/webhooks/{bin}', tag: 'Asynchronous work', summary: 'Empty a bin', responses: { 204: 'Emptied' },
    handler: ({ c, db, param }) => { db.hooks = db.hooks.filter((h) => h.bin !== param('bin')); return c.body(null, 204); },
  }),
  route({
    method: 'get', path: '/api/flaky/{key}', tag: 'Failure and resilience', summary: 'Fail a few times, then work', description: 'Answers 503 for the first `failures` calls with a key, then 200 once, then starts again.',
    query: z.object({ failures: z.coerce.number().int().min(0).max(10).default(2) }),
    responses: { 200: { description: 'It worked', schema: z.object({ attempts: z.int() }) }, 503: 'Not yet' },
    handler: ({ c, db, query, param }) => {
      const { flaky } = countersFor(db);
      const key = param('key').slice(0, 60);
      const attempts = (flaky.get(key) ?? 0) + 1;
      if (attempts <= query.failures) {
        if (flaky.size > 500) flaky.clear();
        flaky.set(key, attempts);
        throw new Problem(503, 'Service unavailable', `Attempt ${attempts} failed. Try again.`, undefined, { 'retry-after': '1' });
      }
      flaky.delete(key);
      return c.json({ attempts });
    },
  }),
  route({
    method: 'get', path: '/api/rate-limited', tag: 'Failure and resilience', summary: 'Hit a rate limit', description: 'Counts calls in a fixed window for each sandbox and combination of settings.',
    query: z.object({ limit: z.coerce.number().int().min(1).max(100).default(5), windowSeconds: z.coerce.number().int().min(1).max(60).default(10) }),
    responses: { 200: { description: 'Allowed', schema: z.object({ remaining: z.int() }) }, 429: 'Too many requests' },
    handler: ({ c, db, query }) => {
      const { windows } = countersFor(db);
      const key = `${query.limit}/${query.windowSeconds}`;
      const now = Date.now();
      let current = windows.get(key);
      if (!current || now - current.startedAt >= query.windowSeconds * 1000) windows.set(key, (current = { startedAt: now, used: 0 }));
      current.used++;
      const reset = Math.ceil((current.startedAt + query.windowSeconds * 1000 - now) / 1000);
      const remaining = Math.max(0, query.limit - current.used);
      const headers = { 'x-ratelimit-limit': String(query.limit), 'x-ratelimit-remaining': String(remaining), 'x-ratelimit-reset': String(reset) };
      if (current.used > query.limit) throw new Problem(429, 'Too many requests', `Try again in ${reset} seconds.`, undefined, { ...headers, 'retry-after': String(reset) });
      return c.json({ remaining }, 200, headers);
    },
  }),
];
