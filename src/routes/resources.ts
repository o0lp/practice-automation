import { z } from 'zod';
import { Problem, notFound } from '../problem.ts';
import { route, type Ctx, type Definition } from '../registry.ts';
import { MAX_ITEMS, money, type Entity, type State } from '../state.ts';
import { requireUser } from '../auth.ts';

const text = (max = 200) => z.string().trim().min(1, 'Required.').max(max);
const isoDate = z.iso.date('Use the format YYYY-MM-DD.');
const entity = { id: z.int(), version: z.int(), createdAt: z.string(), updatedAt: z.string() };

const etag = (item: Entity) => `"v${item.version}"`;

function send(c: Ctx, item: Entity, status: 200 | 201 = 200) {
  c.header('etag', etag(item));
  return c.json(item, status);
}

function checkIfMatch(c: Ctx, item: Entity) {
  const expected = c.req.header('if-match');
  if (expected && expected !== '*' && expected !== etag(item)) {
    throw new Problem(412, 'Precondition failed', `The item has changed. Its current ETag is ${etag(item)}.`);
  }
}

type Options = {
  name: string;
  plural: 'products' | 'employees' | 'todos';
  tag: string;
  schema: z.ZodObject;
  /** Fields that `?field=value` filters on. */
  filters: Record<string, z.ZodType>;
  sortable: [string, ...string[]];
  searchable: string[];
  adminOnly?: boolean;
};

/** The usual list, read, create, replace, update and delete routes for one collection. */
function crud(options: Options): Definition[] {
  const { name, plural, tag, schema, sortable, searchable } = options;
  const collection = `/api/${plural}`;
  const items = (db: State) => db[plural] as (Entity & Record<string, unknown>)[];
  const find = (db: State, id: string) => {
    const item = items(db).find((candidate) => String(candidate.id) === id);
    if (!item) throw notFound(`${name} ${id}`);
    return item;
  };
  const guard = async (c: Ctx, db: State) => { if (options.adminOnly) await requireUser(c, db, ['admin']); };
  const item = z.object({ ...entity, ...schema.shape });
  const secured = options.adminOnly ? { auth: 'bearer' as const } : {};
  const denied: Record<number, string> = options.adminOnly ? { 401: 'No valid token', 403: 'Signed in, but not an admin' } : {};
  const note = options.adminOnly ? ' Needs an admin token.' : '';

  return [
    route({
      method: 'get', path: collection, tag, summary: `List ${plural}`,
      description: 'Pages, sorts, searches and filters. The total is in the body and in `X-Total-Count`; page links are in `Link`.',
      query: z.object({
        q: z.string().max(100).optional().describe(`Searches ${searchable.join(', ')}`),
        sort: z.enum(sortable).default(sortable[0]),
        order: z.enum(['asc', 'desc']).default('asc'),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        ...options.filters,
      }),
      responses: { 200: { description: 'One page of results', schema: z.object({ items: z.array(item), page: z.int(), limit: z.int(), total: z.int(), pages: z.int() }) }, 400: 'A query parameter is not valid' },
      handler: ({ c, db, query }) => {
        const criteria = query as Record<string, unknown> & { q?: string; sort: string; order: string; page: number; limit: number };
        const { page, limit, sort, order } = criteria;
        const q = criteria.q?.toLowerCase();
        const matches = items(db).filter((candidate) =>
          (!q || searchable.some((field) => String(candidate[field]).toLowerCase().includes(q))) &&
          Object.keys(options.filters).every((field) => criteria[field] === undefined || String(candidate[field]) === String(criteria[field])));
        const direction = order === 'desc' ? -1 : 1;
        matches.sort((a, b) => {
          const [x, y] = [a[sort], b[sort]];
          const compared = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''));
          return compared * direction || a.id - b.id;
        });
        const total = matches.length;
        const pages = Math.max(1, Math.ceil(total / limit));
        const link = (target: number, rel: string) => {
          const url = new URL(c.req.url);
          url.searchParams.set('page', String(target));
          return `<${url.pathname}${url.search}>; rel="${rel}"`;
        };
        c.header('x-total-count', String(total));
        c.header('link', [link(1, 'first'), page > 1 && link(page - 1, 'prev'), page < pages && link(page + 1, 'next'), link(pages, 'last')].filter(Boolean).join(', '));
        return c.json({ items: matches.slice((page - 1) * limit, page * limit), page, limit, total, pages });
      },
    }),
    route({
      method: 'post', path: collection, tag, summary: `Create a ${name.toLowerCase()}`, description: `Returns the new item and its URL in \`Location\`.${note}`, ...secured, body: schema,
      responses: { 201: { description: 'Created', schema: item }, ...denied, 409: 'The sandbox is full', 422: 'A field is not valid' },
      handler: async ({ c, db, body }) => {
        await guard(c, db);
        if (items(db).length >= MAX_ITEMS) throw new Problem(409, 'Sandbox full', `A sandbox holds at most ${MAX_ITEMS} ${plural}.`);
        const now = new Date().toISOString();
        const created = { ...(body as object), id: db.nextId++, version: 1, createdAt: now, updatedAt: now };
        items(db).push(created);
        c.header('location', `${collection}/${created.id}`);
        return send(c, created, 201);
      },
    }),
    route({
      method: 'get', path: `${collection}/{id}`, tag, summary: `Read a ${name.toLowerCase()}`,
      headers: { 'If-None-Match': 'Send the last ETag to get a 304 when nothing changed.' },
      responses: { 200: { description: 'The item', schema: item }, 304: 'Not modified', 404: 'No such item' },
      handler: ({ c, db, param }) => {
        const found = find(db, param('id'));
        if (c.req.header('if-none-match') === etag(found)) return new Response(null, { status: 304, headers: { etag: etag(found) } });
        return send(c, found);
      },
    }),
    ...(['put', 'patch'] as const).map((method) => route({
      method, path: `${collection}/{id}`, tag,
      summary: method === 'put' ? `Replace a ${name.toLowerCase()}` : `Update part of a ${name.toLowerCase()}`,
      description: `${method === 'put' ? 'Send every field.' : 'Send only the fields to change.'}${note}`, ...secured,
      headers: { 'If-Match': 'Send the last ETag to refuse the change if someone else edited the item first.' },
      body: method === 'put' ? schema : withoutDefaults(schema),
      responses: { 200: { description: 'The changed item', schema: item }, ...denied, 404: 'No such item', 412: 'The ETag is out of date', 422: 'A field is not valid' },
      handler: async ({ c, db, body, param }) => {
        await guard(c, db);
        const found = find(db, param('id'));
        checkIfMatch(c, found);
        Object.assign(found, body, { version: found.version + 1, updatedAt: new Date().toISOString() });
        return send(c, found);
      },
    })),
    route({
      method: 'delete', path: `${collection}/{id}`, tag, summary: `Delete a ${name.toLowerCase()}`, ...(note && { description: note.trim() }), ...secured,
      responses: { 204: 'Deleted', ...denied, 404: 'No such item', 412: 'The ETag is out of date' },
      handler: async ({ c, db, param }) => {
        await guard(c, db);
        const found = find(db, param('id'));
        checkIfMatch(c, found);
        items(db).splice(items(db).indexOf(found), 1);
        return c.body(null, 204);
      },
    }),
  ];
}

/** Makes every field optional without filling in defaults, so a PATCH never resets a field it didn't mention. */
function withoutDefaults(schema: z.ZodObject): z.ZodObject {
  const shape: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(schema.shape)) {
    shape[key] = (field instanceof z.ZodDefault ? (field.unwrap() as z.ZodType) : (field as z.ZodType)).optional();
  }
  return z.object(shape);
}

const productFields = z.object({
  name: text(100),
  category: z.enum(['Bags', 'Clothing', 'Electronics', 'Home', 'Outdoors', 'Stationery']),
  price: z.number().positive().max(100000).transform(money),
  stock: z.int().min(0).max(100000).default(0),
  rating: z.number().min(0).max(5).default(0),
  description: z.string().max(500).default(''),
});

const employeeFields = z.object({
  firstName: text(60), lastName: text(60), email: z.email('Enter a valid email address.').max(120),
  department: z.enum(['Engineering', 'Finance', 'Marketing', 'People', 'Sales', 'Support']),
  role: text(60), salary: z.number().min(0).max(10_000_000), startDate: isoDate, active: z.boolean().default(true),
});

const todoFields = z.object({
  title: text(200),
  status: z.enum(['todo', 'doing', 'done']).default('todo'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  dueDate: isoDate.nullable().default(null),
});

export const resourceRoutes: Definition[] = [
  ...crud({
    name: 'Product', plural: 'products', tag: 'Products', schema: productFields, adminOnly: true,
    filters: { category: z.string().optional() }, sortable: ['id', 'name', 'price', 'rating', 'stock'], searchable: ['name', 'description'],
  }),
  ...crud({
    name: 'Employee', plural: 'employees', tag: 'Employees', schema: employeeFields,
    filters: { department: z.string().optional(), active: z.enum(['true', 'false']).optional() },
    sortable: ['id', 'firstName', 'lastName', 'department', 'salary', 'startDate'], searchable: ['firstName', 'lastName', 'email', 'role'],
  }),
  ...crud({
    name: 'Todo', plural: 'todos', tag: 'Todos', schema: todoFields,
    filters: { status: z.string().optional(), priority: z.string().optional() },
    sortable: ['id', 'title', 'dueDate', 'status'], searchable: ['title'],
  }),
];
