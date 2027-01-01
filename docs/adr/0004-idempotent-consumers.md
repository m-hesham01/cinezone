# 0004: One shared consumer that ignores repeats

**Status:** accepted, January 1, 2027

## Context

Events arrive at least once (ADR 0003), so every consumer will sometimes see the same one twice. One bad event must not block the events behind it.

## Decision

- `packages/messaging` holds the consumer. A service only lists which events it listens to and what to do with each.
- `ProcessedEvents` records the event's ID in the same MongoDB transaction as the handler's changes. A repeat finds the record and does nothing, and a failure keeps neither.
- A failure is retried with a growing delay. After the last attempt the event goes to `<topic>.dead` with the error, and the next one is handled.
- Events that aren't valid skip the retries, because trying again can't help.
- The consumer is built from small classes and not as a base class to inherit from, which the plan also allowed. The parts can be tested and replaced separately.

## Consequences

- Handlers must make their changes through the session they are given. Anything else, such as sending an email, can happen twice.
- Retries hold up later events in the same partition, so the total delay must stay well under Kafka's 5-minute limit between polls.
- Records of handled events are kept, because replaying an old topic must not repeat its effects.
- A dead-letter copy contains the original event, without the fields its definition lists as secret, such as the one-time link in `AccountEmailRequested`. Such an email can't be replayed; the person asks for a new one.
