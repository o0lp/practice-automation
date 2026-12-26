import { buildSchema, graphql, GraphQLError } from 'graphql';
import { z } from 'zod';
import { Problem } from '../problem.ts';
import { route, type Definition } from '../registry.ts';
import { MAX_ITEMS, type State, type Todo } from '../state.ts';

export const typeDefs = `
type Product { id: Int!, name: String!, category: String!, price: Float!, stock: Int!, rating: Float!, description: String! }
type Todo { id: Int!, title: String!, status: Status!, priority: Priority!, dueDate: String }
type Employee { id: Int!, firstName: String!, lastName: String!, email: String!, department: String!, role: String! }
enum Status { todo doing done }
enum Priority { low medium high }
input NewTodo { title: String!, priority: Priority = medium, dueDate: String }
type Query {
  products(category: String, search: String, first: Int = 20, offset: Int = 0): [Product!]!
  product(id: Int!): Product
  employees(department: String, first: Int = 20, offset: Int = 0): [Employee!]!
  todos(status: Status): [Todo!]!
}
type Mutation {
  addTodo(input: NewTodo!): Todo!
  setTodoStatus(id: Int!, status: Status!): Todo!
  deleteTodo(id: Int!): Boolean!
}`;

const schema = buildSchema(typeDefs);

type Page = { first: number; offset: number };
const page = <T>(list: T[], { first, offset }: Page) => list.slice(Math.max(0, offset), Math.max(0, offset) + Math.min(100, Math.max(0, first)));
const fail = (message: string, code: string) => new GraphQLError(message, { extensions: { code } });

function root(db: State, changed: () => void) {
  const find = (id: number) => {
    const todo = db.todos.find((t) => t.id === id);
    if (!todo) throw fail(`Todo ${id} was not found.`, 'NOT_FOUND');
    return todo;
  };
  return {
    products: (args: Page & { category?: string; search?: string }) =>
      page(db.products.filter((p) => (!args.category || p.category === args.category) && (!args.search || p.name.toLowerCase().includes(args.search.toLowerCase()))), args),
    product: ({ id }: { id: number }) => db.products.find((p) => p.id === id) ?? null,
    employees: (args: Page & { department?: string }) => page(db.employees.filter((e) => !args.department || e.department === args.department), args),
    todos: ({ status }: { status?: string }) => db.todos.filter((t) => !status || t.status === status),
    addTodo: ({ input }: { input: { title: string; priority: Todo['priority']; dueDate?: string } }) => {
      const title = input.title.trim();
      if (!title || title.length > 200) throw fail('The title must have 1 to 200 characters.', 'BAD_USER_INPUT');
      if (input.dueDate && !z.iso.date().safeParse(input.dueDate).success) throw fail('dueDate must use the format YYYY-MM-DD.', 'BAD_USER_INPUT');
      if (db.todos.length >= MAX_ITEMS) throw fail('The sandbox is full.', 'SANDBOX_FULL');
      const now = new Date().toISOString();
      const todo: Todo = { id: db.nextId++, version: 1, createdAt: now, updatedAt: now, title, status: 'todo', priority: input.priority, dueDate: input.dueDate ?? null };
      db.todos.push(todo);
      changed();
      return todo;
    },
    setTodoStatus: ({ id, status }: { id: number; status: Todo['status'] }) => {
      const todo = find(id);
      changed();
      return Object.assign(todo, { status, version: todo.version + 1, updatedAt: new Date().toISOString() });
    },
    deleteTodo: ({ id }: { id: number }) => { db.todos.splice(db.todos.indexOf(find(id)), 1); changed(); return true; },
  };
}

export const graphqlRoutes: Definition[] = [
  route({
    method: 'post', path: '/api/graphql', tag: 'GraphQL and SOAP', summary: 'Run a GraphQL query or mutation',
    description: `Introspection is on. Errors come back with status 200 and an \`errors\` list, as is usual for GraphQL. The schema:\n\n\`\`\`graphql${typeDefs}\n\`\`\``,
    body: z.object({ query: z.string().min(1).max(10_000), variables: z.record(z.string(), z.unknown()).nullish(), operationName: z.string().nullish() }),
    responses: { 200: { description: 'The result', schema: z.object({ data: z.unknown().optional(), errors: z.array(z.unknown()).optional() }) }, 400: 'The query is too complex' },
    handler: async ({ c, db, body }) => {
      if ((body.query.match(/[\w]+/g)?.length ?? 0) > 600) throw new Problem(400, 'Query too complex', 'Ask for fewer fields.');
      return c.json(await graphql({ schema, source: body.query, rootValue: root(db, c.get('touch')), variableValues: body.variables ?? undefined, operationName: body.operationName ?? undefined }));
    },
  }),
];
