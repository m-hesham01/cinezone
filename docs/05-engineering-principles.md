## Engineering principles

These are instructions for whoever writes the code, the Claude Code agent included. CineZone should stay coherent and easy to maintain and extend. Use each principle and pattern where it makes the code clearer, and never add one just to name it: when a choice is close, take the simpler option and record why in an ADR. Each item below names where it actually applies, so nothing has to be forced in.

### The four pillars of object-oriented design

- **Encapsulation:** each aggregate guards its own rules. A Hold changes state only through its own methods (convert, release, expire), and a Showtime refuses a screen that overlaps another showtime; no code outside sets their fields directly.
- **Abstraction:** use cases depend on what something does, not how: PaymentProvider, SeatInventory, SourceAdapter, NotificationChannel, EmailSender, and a repository per aggregate.
- **Inheritance:** only for a real is-a with shared behaviour, such as one DomainError base with a stable error code, or one base Kafka consumer that handles retries, the dead-letter topic and idempotency. Prefer composition everywhere else.
- **Polymorphism:** callers never check which kind they hold. The mock and Paymob providers, reserved and free seating, and the email and in-app channels are swapped behind the same interface.

### SOLID

- **Single responsibility:** HTTP handlers only parse and answer, use cases hold the steps, repositories hold the queries; a renderer formats a message and a channel sends it.
- **Open/closed:** a new notification channel, payment provider, import source or seating mode is a new class plus one line of registration, with no edit to the code that uses it.
- **Liskov substitution:** every implementation of an interface keeps its promises. One shared contract test suite runs against each SeatInventory (never oversell, all or nothing), each NotificationChannel (a repeat sends nothing) and each PaymentProvider (signed, idempotent callbacks).
- **Interface segregation:** small interfaces, such as SupportsAttachments apart from NotificationChannel, and repositories that expose only the queries their use cases need.
- **Dependency inversion:** domain and use case code import no Express, Mongoose, Kafka or Redis. Each service wires its real classes in one composition root at startup; no dependency injection framework is needed.

### Design patterns that earn their place

| Pattern | Where in CineZone | Why it fits |
| --- | --- | --- |
| Ports and adapters | Each service in four folders: domain, application, infrastructure, http | Business rules stay testable without a database or a broker |
| Repository | One per aggregate: Hold, Order, Showtime, Cinema, ReviewItem | Mongoose stays out of domain code |
| Strategy | PaymentProvider (mock, Paymob), SeatInventory (reserved, free seating), NotificationChannel (email, in-app), AdminAlertPolicy | Swapped by configuration or by a showtime’s seating mode |
| Adapter | SourceAdapter for elCinema, TMDB and the seed file; EmailSender for Mailpit, and Resend later | Outside formats never leak into the catalog model |
| State machine | Hold (active, converted, released, expired), Order, ReviewItem | Only allowed transitions are possible, and each one is a unit test |
| Value object | Money in piastres, SeatId, ShowtimeWindow (start, end, cleaning) | No loose numbers or strings for money, seats and times |
| Transactional outbox | Every service that publishes | A database write and its Kafka event can never drift apart |
| Idempotent consumer | Every Kafka consumer, keyed by eventId | Duplicate events, which at-least-once delivery will produce, change nothing |
| Saga, choreographed | The booking flow with the outside payment provider, and showtime cancellation | Steps in different places, each with a defined compensation (below) |
| Factory | Building the right SeatInventory, PaymentProvider and channels from configuration | One place decides which class to use |

**Where a saga is used, and where it isn’t:**

- **Booking with the payment provider:** hold, then payment at the provider, then confirmation and tickets, then notification. Each step reacts to the one before it, and each has a compensation: an unpaid hold expires and frees its seats; a declined payment keeps the hold, so its owner can pay again; a payment that succeeds after the hold expired is voided through the provider and the user is told, unless the seats are still free, in which case they are taken again and booked. Order states record every step, so a stuck order is visible and can be retried.
- **Showtime cancellation:** Catalog publishes ShowtimeCancelled, Booking cancels each booking and voids its payment, and Notification tells each ticket holder. Each step is idempotent, so a replay finishes the job without doing anything twice.
- **Not a saga:** confirming a booking inside Booking. Marking the hold converted, the order paid, creating the tickets and writing BookingConfirmed is one database transaction in one service, which is simpler and stronger.

**Left out on purpose for v1.0.0:** event sourcing, a separate read database (CQRS), a dependency injection framework, a generic base repository and distributed transactions across services. Each adds cost without solving a problem CineZone has yet.

### Data integrity and ACID

- **Replica sets everywhere:** MongoDB multi-document transactions need a replica set, so docker-compose and Testcontainers run each MongoDB as a single-node replica set, matching Atlas, which is already one.
- **Transactions where several documents change together:** a hold and its outbox message; a booking confirmation (hold, order, tickets, outbox); a showtime cancellation and its outbox message; a review item resolved by placing a showtime; each imported item applied with its outbox message. Use the driver’s withTransaction, which retries transient errors, with majority write concern and snapshot reads.
- **Single-document atomicity is enough:** an admin override on a cinema, marking a message read, a check-in done as one conditional update that only succeeds while the ticket is unused, and a cinema’s seating mode switch.
- **Guards in the database itself:** unique indexes on showtime plus seat, showtime plus place number, eventId per consumer, idempotency key and source ID; schema validation on every collection. Redis Lua scripts make holds atomic, and MongoDB stays the record.
- **Across services:** no distributed transactions. Services agree through events, the outbox and the saga steps above, and each consumer can be replayed safely.

### Clean code

- **Mohamed’s rule on returns:** no big or complex return expressions. Do the work in the function body and return one simple variable, for example return result.
- **Small, named pieces:** short functions with one job, names from the domain (hold, showtime, place, review item), early returns over nested conditions, typed DomainErrors over thrown strings.
- **No magic numbers:** the 10-minute hold, 6-seat cap, 20-minute cleaning gap, 150-minute default runtime and alert limits live in one config module per service, read once at startup.
- **No smells:** refuse long parameter lists, god classes, feature envy (a use case reaching into another aggregate’s fields), primitive obsession for money and times, duplicated logic across services (shared code goes in packages), dead or commented-out code, and boolean flags that switch a function’s behaviour.
- **Checked by tools, not memory:** TypeScript in strict mode, ESLint with complexity, depth and function length limits, Prettier, and no new lint warnings in CI, as the definition of done says.

### Easy to extend

Each planned extension is one class, one registration and the shared contract tests: an SMS or WhatsApp channel, the Paymob adapter, a new import source, another seating mode or an email alert for a failed import. If adding one of these needs edits across several services, treat it as a design smell and record the fix in an ADR.
