import type { Request } from 'express';
import { z } from 'zod';
import { invalidRequest } from './problem';

interface RequestShapes<B extends z.ZodRawShape, Q extends z.ZodRawShape, P extends z.ZodRawShape> {
  body?: B;
  query?: Q;
  params?: P;
}

/**
 * Reads the body, query and path of a request. Anything not listed in the shapes is refused, which
 * covers query operators such as `$ne` and dotted keys.
 */
export function readRequest<
  B extends z.ZodRawShape = Record<never, never>,
  Q extends z.ZodRawShape = Record<never, never>,
  P extends z.ZodRawShape = Record<never, never>,
>(req: Request, shapes: RequestShapes<B, Q, P>) {
  const schema = z.object({
    body: z.strictObject(shapes.body ?? ({} as B)),
    query: z.strictObject(shapes.query ?? ({} as Q)),
    params: z.strictObject(shapes.params ?? ({} as P)),
  });
  const input = { body: req.body ?? {}, query: req.query, params: req.params };
  const result = schema.safeParse(input);
  if (!result.success) throw invalidRequest();
  return result.data;
}
