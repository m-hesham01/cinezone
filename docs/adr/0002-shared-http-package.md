# 0002: One shared package for HTTP protections

**Status:** accepted, January 1, 2027

## Context

EN-07 asks for the same protections on every service from the first sprint. The planned folder list had no place for shared HTTP code, and copying it into six services would let them drift apart.

## Decision

- `packages/http` builds every service's Express app: request ID, security headers, body size limit, a 404 for unknown routes and RFC 9457 errors. A service only passes in its routes.
- Routes read input with `readRequest`, which refuses anything not listed in the schema. Keys such as `$ne` and `role.name` are therefore refused with a 400, not stripped as the plan first said. Refusing is stricter and easier to test.
- The gateway makes each request ID. Services keep the ID it forwards only when it is a UUID, so a caller can't write into the logs.

## Consequences

- A new service gets every protection by default.
- A change to this package affects every service, so its tests cover each rule.
