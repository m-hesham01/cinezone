## GitHub practices

The repo should read like a team’s repo: every line of code traces back to an issue, a PR and a green pipeline.

- **One monorepo:** pnpm workspaces with Turborepo, so CI only builds and tests what a PR touches. Layout: apps/mobile, services/gateway, services/identity, services/catalog, services/booking, services/notification, services/ingestion, packages/contracts (shared types and event schemas), packages/authz (roles and permissions), packages/http (security headers, errors and input checks for every service), packages/messaging (Kafka, outbox, consumer helpers), tests/acceptance, tests/e2e, tests/load, infra, docs/adr.
- **Branching:** trunk-based. main is always deployable; short-lived branches named after the issue, for example feat/US-11-seat-holds or fix/42-expired-hold-race. A branch lives a day at most.
- **Commits:** Conventional Commits (feat, fix, test, refactor, ci, docs, chore) with the service as scope, for example feat(booking): add seat hold endpoint. commitlint enforces it in a Husky hook and in CI.
- **Pull requests:** small (aim for under 400 changed lines), squash-merged, with a PR template: linked issue (Closes #12), what changed, how it was tested, screenshots for UI, checklist from the definition of done.
- **Branch protection on main:** PR required, all status checks must pass, linear history, no force pushes, conversations resolved. A required approval would block a solo developer, so use a written self-review on each PR, with an automated reviewer as an optional second pair of eyes.
- **Issues and board:** issue templates for user story, enabler and bug. A GitHub Projects board with Backlog, Ready, In progress, In review and Done, plus fields for priority, points and sprint. Labels per epic and type. One milestone per sprint.
- **Releases:** release-please writes the changelog from commits and opens a release PR; a semver tag per sprint (v0.1.0 to v0.8.0), v1.0.0 at the end of S8.
- **Repo hygiene:** CODEOWNERS, Dependabot for npm, Docker and Actions, secret scanning and push protection on, .editorconfig, ESLint and Prettier, a README with the architecture diagram, badges, how to run locally in one command, and the demo link.
- **Architecture decision records:** one short ADR per real choice in docs/adr, starting with: microservices over a monolith, Kafka over a broker without replay, Redis for holds, the outbox pattern, monorepo layout.

## Definition of ready and done

**A story is Ready when:**

- It is a GitHub issue written as “As a … I want … so that …”, linked to its epic.
- It has Given/When/Then acceptance criteria that can be automated.
- It is estimated at 5 points or less; anything bigger is split.
- API changes and new Kafka events are sketched in the issue.
- Nothing it depends on is still open.

**A story is Done when:**

- Code is merged to main through a PR that links the issue and passes every CI check.
- Unit tests cover the new domain logic, with at least 80% line coverage on changed services.
- Integration tests cover each new endpoint, repository and Kafka producer or consumer.
- Its acceptance scenarios pass in CI against the full stack.
- Every new form field checks its type and format in the app and again in the service, with a test for a wrong value in each.
- The OpenAPI spec and event schemas are updated, and the README if setup changed.
- It is deployed to staging and checked there by hand once.
- No new lint warnings, high-severity vulnerabilities or failing image scans, and every new endpoint has a test that callers who may not see it get a 404. The code follows the Engineering principles tab, and the PR’s self-review says which pattern or interface it used and why, or that none was needed.

**A sprint is Done when** its goal is met, the demo is recorded, the milestone is closed and a pre-release tag (for example v0.3.0) is cut.
