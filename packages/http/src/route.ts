import type { Response, Router } from 'express';
import type { z } from 'zod';
import type { HttpProblem } from './problem';
import { readRequest } from './validate';

export interface RouteAnswer {
  description: string;
  body: z.ZodType;
}

/** Everything the API docs say about a route. The route itself is built from the same object. */
export interface RouteDefinition<Body extends z.ZodRawShape = z.ZodRawShape> {
  method: 'get' | 'post';
  path: string;
  /** The heading it goes under in the docs. */
  group: string;
  summary: string;
  body?: Body;
  /** What it answers when all goes well, by status. */
  answers: Record<number, RouteAnswer>;
  /** Problems of its own, besides those any route can have. */
  problems?: readonly HttpProblem[];
}

export function defineRoute<Body extends z.ZodRawShape = Record<never, never>>(
  definition: RouteDefinition<Body>,
): RouteDefinition<Body> {
  return definition;
}

type BodyOf<Body extends z.ZodRawShape> = z.output<z.ZodObject<Body, z.core.$strict>>;

/** Adds a route whose handler only runs once the request matches its definition. */
export function addRoute<Body extends z.ZodRawShape>(
  routes: Router,
  definition: RouteDefinition<Body>,
  handle: (body: BodyOf<Body>, res: Response) => Promise<void>,
): void {
  routes[definition.method](definition.path, async (req, res) => {
    const { body } = readRequest(req, { body: definition.body });
    await handle(body as BodyOf<Body>, res);
  });
}
