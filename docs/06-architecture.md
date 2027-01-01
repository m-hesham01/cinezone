## Architecture

Five domain services sit behind one API gateway, each with its own database, and they never call each other: they share data only through Kafka events. The gateway is the only synchronous hop.

```mermaid
flowchart TB
  app["Expo app<br/>iOS, Android and web"] -->|HTTPS, JSON| gw["API gateway<br/>JWT check, rate limits, request IDs, routing"]
  gw --> identity["Identity<br/>users, roles"]
  gw --> catalog["Catalog<br/>cinemas, movies, showtimes, review queue"]
  gw --> booking["Booking<br/>holds, orders, tickets"]
  gw --> notification["Notification<br/>email, in-app, system log"]
  gw --> ingestion["Ingestion<br/>imports"]
  ext["elCinema, TMDB<br/>outside CineZone"] -. Wednesdays .-> ingestion
  redis[("Redis<br/>cache, holds, rate limits")]
  gw --- redis
  catalog --- redis
  booking --- redis
  kafka{{"Kafka<br/>user, import items and runs, showtimes,<br/>import results, booking, audit, dead-letter topics"}}
  identity -->|publish| kafka
  ingestion -->|publish| kafka
  catalog <-->|publish and consume| kafka
  booking <-->|publish and consume| kafka
  kafka -->|consume| notification
```

Each service has its own MongoDB database. Arrows into Kafka publish events, arrows out of it consume them; every service also publishes audit events. The dotted line is outside CineZone.

Booking is the core service: it both publishes and consumes. Redis also backs Catalog’s cache and Booking’s seat holds. Ingestion is the only service that reaches outside CineZone.

**Stack:** Node.js 22 and TypeScript, Express, MongoDB with Mongoose (a 2dsphere index for location search), Kafka in KRaft mode, Redis, zod for validation and schemas, libphonenumber-js for phone numbers, argon2id password hashes (@node-rs/argon2), jose for access tokens, nodemailer for email, pino logs, OpenTelemetry traces. Kafka client: @confluentinc/kafka-javascript, which keeps the KafkaJS-style API while KafkaJS itself is no longer actively maintained. Frontend: Expo with Expo Router, TypeScript, TanStack Query, expo-secure-store for the session on phones, expo-location for the user’s position, expo-camera for usher scans, Leaflet with OpenStreetMap tiles for the cinema map. The import service reads elCinema’s pages with Cheerio and calls TMDB’s REST API. Local email goes to Mailpit.

### Services and data ownership

| Service | Owns | Store | Publishes | Consumes |
| --- | --- | --- | --- | --- |
| Gateway | Routing, JWT check, rate limits, request IDs, combined API docs | Redis | None | None |
| Identity | Users, their profiles, roles (moviegoer, admin, usher), the cinema an usher belongs to, refresh tokens | MongoDB identity | UserRegistered, UserRoleChanged, AccountEmailRequested | None |
| Catalog | Cinemas and their locations, screens with their seating mode, formats, seat layouts, movies, showtimes, prices, admin overrides, the review queue; a seats-left count per showtime | MongoDB catalog, Redis cache | ShowtimeScheduled, ShowtimeUpdated, ShowtimeCancelled, ImportRunApplied | Ingestion’s events, and Booking’s events for seats-left counts |
| Booking | Seat inventory per showtime (seats, or a place count for free seating), holds, orders, payments through a provider interface, tickets, check-ins | MongoDB booking, Redis holds | SeatsHeld, HoldReleased, HoldExpired, BookingConfirmed, BookingCancelled, PaymentVoided, TicketCheckedIn | ShowtimeScheduled, ShowtimeUpdated, ShowtimeCancelled |
| Notification | Contact copies of users, delivery channels behind one interface (email and in-app now), templates per channel, delivery log, admin alert rules, the system log | MongoDB notification | None | UserRegistered, UserRoleChanged, AccountEmailRequested, BookingConfirmed, BookingCancelled, PaymentVoided, ImportRunApplied, AuditRecorded, dead-letter topics |
| Ingestion | Import schedule and runs, source adapters for elCinema, TMDB and the seed file | MongoDB ingestion | CinemaImported, MovieImported, ShowtimeImported, ImportRunFinished | None |

Catalog owns what a screen looks like and what a seat costs; Booking owns whether a seat is free. ShowtimeScheduled carries the screen’s layout and prices, so Booking builds each showtime’s seat inventory without ever calling Catalog. Catalog keeps a seats-left count per showtime from Booking’s events, which powers “few seats left” and “sold out” in the showtime lists. Ingestion never writes to Catalog’s database: it publishes what it found, and Catalog decides what to keep. Every service also publishes AuditRecorded for the audit log, and Notification keeps those entries, with each import’s result and any dead-letter alerts, as the admins’ system log.

### Kafka topics and events

| Topic | Key | Events | Producer | Consumers |
| --- | --- | --- | --- | --- |
| identity.user.v1 | userId | UserRegistered, UserRoleChanged | Identity | Notification |
| identity.email.v1 | userId | AccountEmailRequested: confirm email, sign-up attempt on an existing account, reset password | Identity | Notification |
| ingestion.catalog.v1 | source ID | CinemaImported, MovieImported, ShowtimeImported | Ingestion | Catalog |
| ingestion.run.v1 | runId | ImportRunFinished: counts, source errors and how many items the run sent | Ingestion | Catalog |
| catalog.showtime.v1 | showtimeId | ShowtimeScheduled, ShowtimeUpdated, ShowtimeCancelled | Catalog | Booking |
| catalog.import.v1 | runId | ImportRunApplied: outcome (no changes, updated, needs review), counts, review items raised | Catalog | Notification |
| booking.booking.v1 | showtimeId | SeatsHeld, HoldReleased, HoldExpired, BookingConfirmed, BookingCancelled, PaymentVoided, TicketCheckedIn | Booking | Notification, Catalog |
| system.audit.v1 | service | AuditRecorded | Every service | Notification |
| \<topic>.dlq | same | Messages that failed 5 retries | Any consumer | Manual replay script; Notification for admin alerts |

- **Envelope:** every message has eventId, type, version, occurredAt, correlationId, producer and data. Schemas live in packages/contracts and are checked in CI.
- **Ordering:** keying the showtime and booking topics by showtimeId keeps every change to one showtime’s seats in order on one partition.
- **Delivery:** at least once. Producers write to an outbox collection in the same MongoDB transaction as the change, and a relay publishes it. Consumers record each eventId they handle under a unique index, so a repeat does nothing.
- **Failures:** retry with backoff, then send to the topic’s dead-letter topic, named <topic>.dead, with the error attached.
- **Account emails:** AccountEmailRequested can carry a one-time link, so identity.email.v1 has its own short retention, and the link is removed from the outbox once published and from any dead-letter copy.
- **Audit events:** system.audit.v1 keeps its events until US-28 has loaded them into the system log.

### How a seat hold works

1. The app calls POST /api/v1/holds with a showtime, up to 6 seats and an Idempotency-Key. If the user already holds seats for another showtime, Booking answers 409 with that booking so the app can offer to complete or release it.
2. Booking runs one Redis Lua script that sets a key per seat (showtime and seat) with NX and a 10-minute expiry, all seats or none, and records the user’s active hold.
3. Booking saves the hold (with expiresAt) and a SeatsHeld outbox message in one transaction; if that fails, it deletes the Redis keys.
4. A sweeper runs every 15 seconds, marks holds past expiresAt as expired, frees their keys and publishes HoldExpired. The Redis expiry is the safety net if the sweeper is down.
5. At checkout, Booking creates a pending order and asks the payment provider for a payment page. When the provider’s signed webhook reports success, one transaction marks the hold converted, the order paid, creates the tickets and writes BookingConfirmed. A unique index on showtime plus seat in tickets is the last guard against a double booking.
6. Resuming: GET /api/v1/me/bookings/active returns the user’s active hold with its showtime, seats and time left. The app checks it on launch and whenever it comes back to the foreground, and shows Complete your booking. The seat map marks seats held by the caller as theirs. A declined payment marks only that payment failed; the hold stays active, so paying again starts a new payment on the same hold.

**Free seating:** holds go through one SeatInventory interface with two implementations, picked by the showtime’s seating mode. ReservedSeatInventory is the per-seat Redis keys above. CapacityInventory keeps one counter of places left per showtime: the same kind of Lua script takes N places only if that many are left, and each hold key carries its count, so release and expiry give the places back. At payment each ticket gets a place number from 1 to the capacity, and a unique index on showtime plus place number is the last guard against overselling, as seat numbers are for reserved seats. Steps 1, 4, 5 and 6 don’t change. The interface goes in with US-11 in S4, so free seating in S7 adds a class instead of changing Booking.

### Payments

Booking talks to payments through one PaymentProvider interface with two adapters, chosen by configuration (PAYMENT\_PROVIDER=mock or paymob).

- **Mock provider (v1.0.0):** a small checkout page with “succeed” and “decline” buttons, which then calls Booking’s webhook with the same payload shape and HMAC signature scheme as Paymob’s transaction callback. Costs nothing and needs no account.
- **Paymob adapter:** creates a payment through Paymob’s API and checks Paymob’s HMAC on the callback. Planned for S5: the Paymob account is open and its dashboard shows test keys, not yet tried. Until then the mock provider stands in.
- **Webhook endpoint:** POST /api/v1/payments/webhooks/{provider}, public, rejected with 401 unless the HMAC matches, handled once per transaction ID.
- **Why it matters:** the swap needs no change outside the adapter, which is the point of the interface and a good design story for Egyptian recruiters who know Paymob.

### Maps and location

Google Maps doesn’t fit a zero budget: every Google Maps Platform project needs a billing account and API key, even where mobile map loads are unlimited ([Google docs](https://developers.google.com/maps/documentation/android-sdk/usage-and-billing)). Expo’s own map library also uses Google Maps on Android, which needs that key, and it doesn’t cover the web build ([Expo blog](https://expo.dev/blog/introducing-expo-maps-a-modern-maps-api-for-expo-developers)).

- **Map:** Leaflet with OpenStreetMap tiles, using react-leaflet on web and the same Leaflet map inside a WebView on iOS and Android. No key, no card, one component, with the required OpenStreetMap attribution. OpenStreetMap’s own tile servers are meant for light use, which suits a demo; a free-tier tile provider can replace the tile URL if traffic grows.
- **Nearest cinemas:** the app sends the position from expo-location, and Catalog answers with a MongoDB $near query on a 2dsphere index, returning distance per cinema. If location is denied, the app falls back to a city picker.
- **Directions:** a Directions button opens the phone’s own maps app with the cinema’s coordinates, which costs nothing.

### Data import

Ingestion runs every Wednesday at 11:00 Cairo time, after Egyptian cinemas update showtimes and add new releases that morning, and once more at 17:00 to catch late updates. A lighter run on Sundays refreshes showtimes only, for mid-week changes. Schedules use the Africa/Cairo time zone rather than a fixed UTC offset, since Egypt’s clocks change for summer. An admin can also start a run from the admin portal. Each source sits behind one SourceAdapter interface, so a source can be swapped or switched off without touching Catalog.

- **Adapters:** elCinema for cinemas, formats, movies and showtimes; TMDB for posters, plots and running times; a seed file for tests and as a fallback when a source is down.
- **Polite scraping:** a few seconds between requests, a user agent that names CineZone, pages cached during a run, nothing scraped stored in git. elCinema’s copyright page allows copying for non-commercial use as long as their notices are kept ([elCinema copyright](https://elcinema.com/en/copyrights/)), so the About screen credits elCinema.com.
- **TMDB credit:** the TMDB logo and the notice “This product uses the TMDB API but is not endorsed or certified by TMDB” in the About screen, as TMDB’s terms ask ([TMDB FAQ](https://developer.themoviedb.org/docs/faq)). The API key lives in GitHub secrets.
- **Merging:** Catalog upserts by source ID, so a rerun changes nothing that hasn’t changed. Fields an admin has edited are locked against imports.
- **Screens and locations:** each cinema gets screens from our templates, at least one per format elCinema lists for it. Addresses are turned into map pins with OpenStreetMap’s geocoder, one request per second, and the admin fixes any pin that’s off. Screens are reused through the day: Catalog places each showtime on a screen of its format that is free for the showtime’s whole time range plus cleaning, whatever that screen showed earlier.
- **Failures:** one cinema’s page failing marks the run partial and moves on; the page becomes a review item. Catalog closes each run once it has applied every item that ImportRunFinished says the run sent, or 10 minutes after that event, then publishes one ImportRunApplied with the outcome; anything still missing becomes a review item. Notification turns that event into the single admin message of US-26.

### Notifications

Booking only publishes BookingConfirmed; it never knows how anyone is told. Notification turns events into messages through small interfaces, so a new channel such as SMS or WhatsApp is a new class and one line of registration, with no change to Booking or to the existing channels.

- **NotificationChannel:** one method, send(recipient, message), returning a delivery result. EmailChannel and InAppChannel implement it in v1.0; SmsChannel and WhatsAppChannel can follow.
- **EmailSender:** the email channel depends on this interface, not on a provider. SmtpEmailSender sends to Mailpit, which is the demo inbox in v1.0; a ResendEmailSender can replace it later through configuration.
- **MessageRenderer:** one renderer per channel turns a notification type and its data into text, HTML or a short message, kept apart from sending.
- **Capabilities:** channels that can carry a QR image also implement SupportsAttachments; text-only channels aren’t forced to.
- **Dispatcher:** picks the channels for each notification from the user’s preferences and the channels registered at startup, and records one delivery per channel, keyed by event ID and channel so a repeat sends nothing.
- **How each principle shows:** rendering and sending are separate classes (single responsibility); channels are added, not edited (open/closed); every channel honours the same contract and idempotency rule (Liskov); attachments are a separate interface (interface segregation); the dispatcher depends on interfaces injected at startup (dependency inversion). Each gets a short ADR.
- **Demo inbox:** the Messages screen in the app shows each user their in-app messages and a copy of every email sent to them, except those carrying a confirmation code or reset link, so a recruiter with a demo account sees the confirmation without access to Mailpit itself.

**Admin alerts and system log:** admin messages use the same InAppChannel and Dispatcher, with an AdminAlertPolicy deciding what is worth an alert. Only ImportRunApplied (one message per run), dead-letter messages (one alert per topic per hour), a reused refresh token and 10 or more lockouts in 15 minutes raise one. Everything else that arrives on system.audit.v1 is only written to the system log, an append-only collection that admins can read and nobody can edit. Notification learns who the admins are from UserRegistered and UserRoleChanged, so it never calls Identity. An email or WhatsApp alert for a failed run can be added later as another channel, with no change to the rules.

### Caching

| What | Where | Pattern | TTL | Cleared when |
| --- | --- | --- | --- | --- |
| Now Showing grid | Catalog | Cache-aside | 5 min | A showtime is scheduled or cancelled |
| Cinema list and details | Catalog | Cache-aside | 1 h | An import or an admin edit |
| Showtimes per movie or cinema, with seats left | Catalog | Cache-aside, versioned keys | 60 s | A showtime or its seats-left count changes |
| Seat availability per showtime | Booking | Snapshot | 2 s | A hold, expiry or payment on that showtime |
| Seat holds and each user’s active hold | Booking | Redis key per seat as the lock | 10 min | Payment, release or expiry |
| Rate limit counters | Gateway | Sliding window | 1 min | Never, they expire |
| Idempotency keys | Booking | Stored first response | 24 h | Never, they expire |
