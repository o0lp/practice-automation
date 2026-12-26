// lesson:api-test
import { expect, test } from '../practice-test';

test('a new to-do can be read back', { tag: '@smoke' }, async ({ api }) => {
  const created = await api.post('/api/todos', { data: { title: 'Learn API testing' } });
  expect(created.status()).toBe(201);

  const read = await api.get(created.headers().location!);
  expect(await read.json()).toMatchObject({ title: 'Learn API testing', status: 'todo' });
});

test('a to-do without a title is refused', async ({ api }) => {
  const response = await api.post('/api/todos', { data: { title: '' } });

  expect(response.status()).toBe(422);
  expect((await response.json()).errors[0].field).toBe('title');
});
// end:api-test
