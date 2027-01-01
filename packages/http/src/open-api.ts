import { z } from 'zod';
import { invalidRequest, payloadTooLarge, problemSchema, type HttpProblem } from './problem';
import type { RouteDefinition } from './route';

const PROBLEM = { $ref: '#/components/schemas/Problem' };

type Operation = Record<string, unknown>;

export interface OpenApiDocument {
  openapi: '3.1.0';
  info: { title: string; version: string; description?: string };
  /** By path, then by method. */
  paths: Record<string, Record<string, Operation>>;
  components: object;
}

/** Describes routes as an OpenAPI 3.1 document, from the definitions they are built with. */
export function createOpenApi(
  info: OpenApiDocument['info'],
  routes: readonly RouteDefinition[],
): OpenApiDocument {
  const paths: OpenApiDocument['paths'] = {};
  for (const route of routes) {
    paths[route.path] = { ...paths[route.path], [route.method]: describe(route) };
  }
  const components = { schemas: { Problem: toJsonSchema(problemSchema) } };
  return { openapi: '3.1.0', info, paths, components };
}

function describe({ group, summary, body, answers, problems = [] }: RouteDefinition): Operation {
  const successes = Object.entries(answers).map(([status, answer]) => {
    const content = { 'application/json': { schema: toJsonSchema(answer.body) } };
    return [status, { description: answer.description, content }];
  });
  const inputProblems = body ? [invalidRequest(), payloadTooLarge()] : [];
  const responses = {
    ...Object.fromEntries(successes),
    ...describeProblems([...inputProblems, ...problems]),
    default: problemResponse('Something went wrong.'),
  };
  const operation = { tags: [group], summary, responses };
  if (!body) return operation;

  const content = { 'application/json': { schema: toJsonSchema(z.strictObject(body)) } };
  return { ...operation, requestBody: { required: true, content } };
}

/** OpenAPI has one description per status, so problems that share a status are listed in it. */
function describeProblems(problems: readonly HttpProblem[]) {
  const byStatus = Map.groupBy(problems, ({ status }) => status);
  const entries = [...byStatus].map(([status, sameStatus]) => {
    const lines = sameStatus.map(({ code, title }) => `\`${code}\`: ${title}`);
    return [status, problemResponse(lines.join('\n\n'))];
  });
  const responses = Object.fromEntries(entries);
  return responses;
}

function problemResponse(description: string) {
  const response = { description, content: { 'application/problem+json': { schema: PROBLEM } } };
  return response;
}

function toJsonSchema(schema: z.ZodType): object {
  const jsonSchema = z.toJSONSchema(schema, { io: 'input' });
  // OpenAPI 3.1 already says which JSON Schema version it uses.
  delete jsonSchema.$schema;
  return jsonSchema;
}
