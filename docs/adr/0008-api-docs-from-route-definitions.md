# 0008: API docs made from the route definitions

**Status:** accepted, January 1, 2027

## Context

The plan asks for OpenAPI 3.1 generated from the zod schemas, one combined Swagger UI at `/docs`, and a CI failure when the generated file is out of date. Docs kept beside the code drift from it, and the gateway can't import another service's code.

## Decision

- A route is described once, in an object with its path, input, answers and problems. `addRoute` builds the route from that object and `createOpenApi` describes it from the same one, so a route can't check something the docs don't say.
- zod already turns its schemas into JSON Schema, which OpenAPI 3.1 uses, so no generator library is needed.
- `pnpm openapi` writes one file per service, and the gateway combines them into the public one. Only the routes the gateway lets through are included. Both files are committed, and a test in each service fails when its file is out of date.
- The gateway serves the page with the official `swagger-ui-dist` files, under a content security policy that allows no inline scripts or styles.

## Consequences

- Adding a public route means defining it in its service, listing it in the gateway's `public-routes.ts` and running `pnpm openapi`. Listing a route its service doesn't describe fails.
- The definition is where US-03 can add the permission every route must declare.
- Query and path parameters aren't described yet, because no route takes any. The first one that does (US-06) adds them.
- The docs are public. Before the first admin route arrives, decide whether it belongs on the page.
