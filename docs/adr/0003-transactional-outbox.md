# 0003: A polling relay for the transactional outbox

**Status:** accepted, January 1, 2027

## Context

A service must never save a change without its event, or publish an event for a change that was rolled back. MongoDB and Kafka can't share a transaction.

## Decision

- `Outbox.add` saves the event in the same MongoDB transaction as the change, and refuses to run outside one.
- `OutboxRelay` polls for saved events, publishes them oldest first and deletes each one only after Kafka has stored it. Deleting also removes one-time links, as the plan asks.
- Polling was chosen over MongoDB change streams. It needs no resume tokens and recovers from a crash by itself, at the cost of a short delay.

## Consequences

- Events arrive at least once. A crash between publishing and deleting sends an event again, so every consumer must ignore an `eventId` it has already handled.
- Several copies of a service can each run a relay. They may repeat events, which consumers already handle.
- Order follows the time an event was saved. A delivery that fails partway can repeat or reorder events, so a consumer that depends on order must compare versions.
