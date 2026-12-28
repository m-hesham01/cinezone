## Testing strategy

Tests are written with the story, not after it: the acceptance scenario first, then unit and integration tests as the code takes shape.

| Level | What it proves | Tools | Runs on |
| --- | --- | --- | --- |
| Unit | Domain rules: hold limits, expiry, one active hold per user, showtime overlap and screen reuse, free-seating capacity, import run outcome, which events raise an admin alert, price totals, token rotation, ticket entry window | Jest with ts-jest, no I/O | Every commit and PR |
| Integration | Each service with its real MongoDB, Redis and Kafka: repositories, nearest-cinema queries, import adapters against hand-made HTML fixtures shaped like elCinema’s pages, outbox relay, consumers, HTTP routes | Jest, Supertest, Testcontainers | Every PR, only for changed services |
| Contract | Producers and consumers agree on every event and on the gateway’s routes | Schema tests in packages/contracts, generated OpenAPI checked against a snapshot | Every PR |
| Acceptance | Each Given/When/Then scenario from this doc, end to end through the gateway | Cucumber.js against the full docker-compose stack | Every PR and after each staging deploy |
| UI end to end | Sign in, pick a movie, hold seats, reload and resume the booking, pay, view the ticket | Playwright on the Expo web build; Maestro flows on a phone for the demo | Every PR (Playwright), by hand before release (Maestro) |
| Load | Zero double bookings and no free-seating overselling under contention; hold endpoint latency | k6 with 200 virtual users | Nightly and before each release |

**Targets:** 80% line coverage on domain and application code (not on generated or wiring code), every Must scenario automated, no flaky test left in main for more than a day.
