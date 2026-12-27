import { Hono, type Context } from 'hono';
import type { z } from 'zod';
import { Problem } from './problem.ts';
import type { State } from './state.ts';

export type Env = {
  Bindings: { ASSETS: Fetcher; SANDBOX: DurableObjectNamespace; PER_VISITOR: RateLimit };
  Variables: { db: State; touch: () => void };
};
export type Ctx = Context<Env>;
export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type Auth = 'bearer' | 'basic' | 'apiKey';
export type Reply = string | { description: string; schema?: z.ZodType; type?: string };

type Schema = z.ZodType | undefined;
type Out<S extends Schema> = S extends z.ZodType ? z.output<S> : undefined;

export type Definition<B extends Schema = Schema, Q extends Schema = Schema> = {
  method: Method;
  /** OpenAPI style, for example `/api/products/{id}`. */
  path: string;
  tag: string;
  summary: string;
  description?: string;
  auth?: Auth;
  body?: B;
  query?: Q;
  /** Request headers worth documenting, name to description. */
  headers?: Record<string, string>;
  /** Content type of a request body that the handler reads for itself. */
  rawBody?: string;
  responses: Record<number, Reply>;
  handler: (input: { c: Ctx; db: State; body: Out<B>; query: Out<Q>; param: (name: string) => string }) => Response | Promise<Response>;
};

/** Defines a route. The same definition serves the request and documents it, so the two can't drift apart. */
export function route<B extends Schema = undefined, Q extends Schema = undefined>(definition: Definition<B, Q>): Definition {
  return definition as unknown as Definition;
}

const MAX_BODY_BYTES = 64 * 1024;

function toFieldErrors(error: z.ZodError) {
  return error.issues.map((issue) => ({ field: issue.path.join('.') || '(body)', message: issue.message }));
}

async function readJson(c: Ctx): Promise<unknown> {
  const type = c.req.header('content-type') ?? '';
  if (!/^application\/(.+\+)?json\b/i.test(type)) {
    throw new Problem(415, 'Unsupported media type', 'Send the body as application/json.');
  }
  const text = await c.req.text();
  if (text.length > MAX_BODY_BYTES) throw new Problem(413, 'Content too large', 'The body limit is 64 KB.');
  try {
    return JSON.parse(text);
  } catch {
    throw new Problem(400, 'Malformed JSON', 'The body is not valid JSON.');
  }
}

export function createApp(definitions: Definition[]) {
  const app = new Hono<Env>();

  app.onError((error, c) => {
    if (error instanceof Problem) return error.toResponse(c.req.path);
    console.error(error);
    return new Problem(500, 'Internal server error', 'Something went wrong on our side. This one is not part of the practice.').toResponse(c.req.path);
  });

  // The Durable Object passes its data in through the environment. Stateless routes have none.
  app.use('*', async (c, next) => {
    const { db, touch } = c.env as unknown as Env['Variables'];
    c.set('db', db);
    c.set('touch', touch);
    await next();
  });

  for (const definition of definitions) {
    const honoPath = definition.path.replace(/\{(\w+)\}/g, ':$1');
    app.on(definition.method.toUpperCase(), honoPath, async (c) => {
      let query: unknown;
      if (definition.query) {
        const parsed = definition.query.safeParse(c.req.query());
        if (!parsed.success) throw new Problem(400, 'Invalid query', 'One or more query parameters are not valid.', toFieldErrors(parsed.error));
        query = parsed.data;
      }
      let body: unknown;
      if (definition.body) {
        const parsed = definition.body.safeParse(await readJson(c));
        if (!parsed.success) throw new Problem(422, 'Validation failed', 'One or more fields are not valid.', toFieldErrors(parsed.error));
        body = parsed.data;
      }
      const param = (name: string) => c.req.param(name) ?? '';
      return definition.handler({ c, db: c.get('db'), body: body as undefined, query: query as undefined, param });
    });
  }

  return app;
}

/** The methods that work at a path, or an empty list when no route has that path. */
export function allowedMethods(definitions: Definition[], path: string): string[] {
  const methods = definitions
    .filter((d) => new RegExp(`^${d.path.replace(/\{\w+\}/g, '[^/]+')}$`).test(path))
    .map((d) => d.method.toUpperCase());
  if (methods.length === 0) return [];
  return [...new Set([...methods, ...(methods.includes('GET') ? ['HEAD'] : []), 'OPTIONS'])];
}
