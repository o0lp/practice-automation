import { DurableObject } from 'cloudflare:workers';
import { getCookie } from 'hono/cookie';
import { allRoutes, sandboxed, stateless } from './definitions.ts';
import { Problem } from './problem.ts';
import { createApp, allowedMethods, type Ctx, type Env } from './registry.ts';
import { seed, type State } from './state.ts';

const HOUR = 3600_000;
const SHARED = 'shared';
const MAX_REQUEST_BYTES = 6 * 1024 * 1024;

const sandboxApp = createApp(sandboxed);
const worker = createApp(stateless);

/** One private copy of the practice data. The data is only saved once something changes it. */
export class Sandbox extends DurableObject<Env['Bindings']> {
  #db: State | undefined;

  /** Loads once. Requests that arrive meanwhile wait, so they can't each end up with their own copy. */
  async #load(): Promise<State> {
    if (this.#db) return this.#db;
    return this.ctx.blockConcurrencyWhile(async () => (this.#db ??= (await this.ctx.storage.get<State>('state')) ?? seed()));
  }

  override async fetch(request: Request): Promise<Response> {
    const db = await this.#load();
    let changed = request.method !== 'GET' && request.method !== 'HEAD';
    const response = await sandboxApp.fetch(request, { ...this.env, db, touch: () => { changed = true; } } as never);
    if (changed) {
      await this.ctx.storage.put('state', db);
      if ((await this.ctx.storage.getAlarm()) === null) {
        await this.ctx.storage.setAlarm(Date.now() + (request.headers.get('x-sandbox-id') === SHARED ? HOUR : 24 * HOUR));
      }
    }
    return response;
  }

  override async alarm() {
    this.#db = undefined;
    await this.ctx.storage.deleteAll();
  }
}

/** The sandbox comes from the `X-Sandbox-Id` header, the `sandbox` query parameter, or the cookie the site sets. */
function sandboxId(c: Ctx): string {
  const id = c.req.header('x-sandbox-id') ?? c.req.query('sandbox') ?? getCookie(c, 'sandbox') ?? SHARED;
  if (!/^[\w-]{1,64}$/.test(id)) throw new Problem(400, 'Invalid sandbox', 'A sandbox id has 1 to 64 letters, digits, dashes or underscores.');
  return id;
}

worker.all('*', async (c) => {
  const allowed = allowedMethods(allRoutes, c.req.path);
  if (allowed.length === 0) throw new Problem(404, 'Not found', `There is no API route at ${c.req.path}.`);
  if (!allowed.includes(c.req.method)) {
    const allow = allowed.join(', ');
    throw new Problem(405, 'Method not allowed', `${c.req.method} is not supported here. Allowed: ${allow}.`, undefined, { allow });
  }
  const id = sandboxId(c);
  const headers = new Headers(c.req.raw.headers);
  headers.set('x-sandbox-id', id);
  const response = await c.env.SANDBOX.get(c.env.SANDBOX.idFromName(id)).fetch(new Request(c.req.raw, { headers }));
  const result = new Response(response.body, response);
  result.headers.set('x-sandbox-id', id);
  return result;
});

function withCommonHeaders(response: Response): Response {
  if (response.status === 101) return response;
  const result = new Response(response.body, response);
  result.headers.set('access-control-allow-origin', '*');
  result.headers.set('access-control-expose-headers', '*');
  result.headers.set('x-content-type-options', 'nosniff');
  // Nothing the API returns should ever run as a page, whatever someone puts in it.
  result.headers.set('content-security-policy', "default-src 'none'; frame-ancestors 'self'");
  if (!result.headers.has('cache-control')) result.headers.set('cache-control', 'no-store');
  return result;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method === 'OPTIONS') {
      const allow = allowedMethods(allRoutes, pathname).join(', ') || 'OPTIONS';
      return withCommonHeaders(new Response(null, {
        status: 204,
        headers: { allow, 'access-control-allow-methods': allow, 'access-control-allow-headers': request.headers.get('access-control-request-headers') ?? '*', 'access-control-max-age': '600' },
      }));
    }
    if (Number(request.headers.get('content-length') ?? 0) > MAX_REQUEST_BYTES) {
      return withCommonHeaders(new Problem(413, 'Content too large', 'The request is too large.').toResponse(pathname));
    }
    // Comes before the sandbox, whose requests and saved changes are what a flood would use up. A counter that is out of order turns nobody away.
    const { success } = await env.PER_VISITOR.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' }).catch(() => ({ success: true }));
    if (!success) {
      return withCommonHeaders(new Problem(429, 'Too many requests', 'This free site takes 1,500 API requests a minute from one address. For load tests, run your own copy: https://github.com/o0lp/practice-automation#run-it-yourself', undefined, { 'retry-after': '60' }).toResponse(pathname));
    }
    return withCommonHeaders(await worker.fetch(request, env, ctx));
  },
} satisfies ExportedHandler<Env['Bindings']>;
