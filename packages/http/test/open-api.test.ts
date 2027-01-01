import { z } from 'zod';
import { createOpenApi, defineRoute, HttpProblem } from '../src';

const item = z.object({ id: z.uuid() });
const list = defineRoute({
  method: 'get',
  path: '/items',
  group: 'Items',
  summary: 'List items',
  answers: { 200: { description: 'The items.', body: z.array(item) } },
});
const add = defineRoute({
  method: 'post',
  path: '/items',
  group: 'Items',
  summary: 'Add an item',
  body: { name: z.string().max(5) },
  answers: { 201: { description: 'Added.', body: item } },
  problems: [new HttpProblem(400, 'NAME_TAKEN', 'That name is taken.')],
});

describe('createOpenApi', () => {
  const { paths } = createOpenApi({ title: 'Test', version: '1' }, [list, add]);

  it('keeps every method of a path', () => {
    expect(Object.keys(paths['/items'] ?? {})).toEqual(['get', 'post']);
  });

  it('describes the input as strictly as it is checked', () => {
    const schema = {
      type: 'object',
      properties: { name: { type: 'string', maxLength: 5 } },
      required: ['name'],
      additionalProperties: false,
    };
    expect(paths['/items']?.post).toMatchObject({
      requestBody: { required: true, content: { 'application/json': { schema } } },
    });
    expect(paths['/items']?.get).not.toHaveProperty('requestBody');
  });

  it('lists problems that share a status together', () => {
    const description =
      '`INVALID_REQUEST`: The request is not valid.\n\n`NAME_TAKEN`: That name is taken.';
    expect(paths['/items']?.post).toMatchObject({ responses: { 400: { description } } });
  });
});
