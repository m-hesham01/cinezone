# 0001: One monorepo with pnpm and Turborepo

**Status:** accepted, December 31, 2026

## Context

CineZone has an app, a gateway and five services that share event schemas and permissions. One developer maintains all of them.

## Decision

- One repository with pnpm workspaces. Turborepo runs build, typecheck and test, and caches what hasn't changed.
- TypeScript stays on 6.0 for now. `ts-jest` and `typescript-eslint` don't support 7 yet.
- Services compile to CommonJS, which Jest runs without experimental flags.

## Consequences

- A change to a shared package and everything that uses it lands in one pull request.
- Moving to TypeScript 7 waits for both tools. Dependabot will show when they are ready.
