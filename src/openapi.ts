import { z } from 'zod';
import type { Definition } from './registry.ts';

const problem = {
  type: 'object',
  properties: {
    type: { type: 'string' }, title: { type: 'string' }, status: { type: 'integer' }, detail: { type: 'string' }, instance: { type: 'string' },
    errors: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
  },
};

type JsonSchema = { properties?: Record<string, JsonSchema & { description?: string }>; required?: string[] } & Record<string, unknown>;

const convert = (schema: z.ZodType, io: 'input' | 'output') => {
  const { $schema: _, ...rest } = z.toJSONSchema(schema, { io, unrepresentable: 'any' }) as JsonSchema;
  return rest as JsonSchema;
};

function parameters(definition: Definition) {
  const inPath = [...definition.path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({ name, in: 'path', required: true, schema: { type: 'string' } }));
  const query = definition.query ? convert(definition.query, 'input') : {};
  const inQuery = Object.entries(query.properties ?? {}).map(([name, { description, ...schema }]) =>
    ({ name, in: 'query', required: query.required?.includes(name) ?? false, ...(description && { description }), schema }));
  const inHeader = Object.entries(definition.headers ?? {}).map(([name, description]) => ({ name, in: 'header', required: false, description, schema: { type: 'string' } }));
  return [...inPath, ...inQuery, ...inHeader];
}

function requestBody(definition: Definition) {
  if (definition.body) return { required: true, content: { 'application/json': { schema: convert(definition.body, 'input') } } };
  if (!definition.rawBody) return undefined;
  const schema = definition.rawBody === 'multipart/form-data'
    ? { type: 'object', properties: { file: { type: 'array', items: { type: 'string', format: 'binary' } } } }
    : definition.rawBody.includes('form') ? { type: 'object', additionalProperties: { type: 'string' } } : { type: 'string' };
  return { required: false, content: { [definition.rawBody]: { schema } } };
}

function responses(definition: Definition) {
  return Object.fromEntries(Object.entries(definition.responses).map(([status, reply]) => {
    if (typeof reply === 'string') {
      return [status, { description: reply, ...(Number(status) >= 400 && { content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } } }) }];
    }
    const type = reply.type ?? 'application/json';
    return [status, { description: reply.description, content: { [type]: { schema: reply.schema ? convert(reply.schema, 'output') : { type: 'string' } } } }];
  }));
}

export function openApi(definitions: Definition[], version: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const definition of definitions) {
    const { method, path, tag, summary, description, auth } = definition;
    const words = `${method} ${path.replace('/api/', '')}`.split(/[^A-Za-z0-9]+/).filter(Boolean);
    (paths[path] ??= {})[method] = {
      operationId: words.map((word, i) => (i ? word[0]!.toUpperCase() + word.slice(1) : word)).join(''),
      tags: [tag], summary, ...(description && { description }), ...(auth && { security: [{ [auth]: [] }] }),
      parameters: parameters(definition), requestBody: requestBody(definition), responses: responses(definition),
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Practice Automation API', version,
      description: 'An API for practising API test automation. All data is made up.\n\nSend `X-Sandbox-Id: <any id you like>` with every request to get your own private copy of the data. Without it you share one public sandbox with everyone else.\n\nErrors use `application/problem+json` (RFC 9457).',
      license: { name: 'MIT', identifier: 'MIT' },
    },
    servers: [{ url: '/' }],
    tags: [...new Set(definitions.map((d) => d.tag))].map((name) => ({ name })),
    paths,
    components: {
      schemas: { Problem: problem },
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, basic: { type: 'http', scheme: 'basic' }, apiKey: { type: 'apiKey', in: 'header', name: 'X-Api-Key' } },
    },
  };
}
