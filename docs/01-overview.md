# CineZone: cinema booking app product plan

Dec 28, 2026 · @Mohamed

CineZone is a cross-platform app for booking exact seats across a network of partner cinemas: pick a movie or a cinema, a format such as IMAX or 4DX, a showtime and your seats, then pay. It ships as v1.0.0 in about 17 working days across 9 micro-sprints, built and run like a production product.

## Product vision

**Vision:** booking a cinema seat should take under a minute, and a crash or a declined card should never lock you out of your own seats.

**Problem:** in cinema apps used in Egypt today, a crash or a rejected payment leaves the seats held by the very person who wanted them. Reopening the app shows them as taken, and the only fix is to wait 10 to 15 minutes for the hold to lapse. Each chain also has its own app, so comparing showtimes means switching apps.

**Why it suits the portfolio:** seat contention, timed holds, location search and an asynchronous pay, confirm and notify flow give each service, Kafka topic and Redis key a real reason to exist.

**Success measures for v1.0.0:**

- Zero double-booked seats when 200 simulated users race for the same 50 seats (k6 load test), and no free-seating showtime ever sells more tickets than its capacity.
- A user who leaves mid-booking reopens the app and finishes with the same seats while the hold lasts, in every acceptance run.
- An unpaid hold frees its seats within 60 seconds of expiring.
- Ticket email sent within 10 seconds of payment confirmation.
- The weekly import runs without manual fixes, and admin edits survive it. Every run ends in one admin message, and anything it couldn’t settle is in the review queue.
- Every Must story and the security suite have passing acceptance tests on staging, and no caller can confirm that an admin route or another user’s booking exists.
- Public demo: web build at a URL and mobile build through Expo, showing what’s really on in Egyptian cinemas under made-up cinema names.

## Personas

These are example users, one per role, to keep the stories easy to read. CineZone supports any number of moviegoers, admins and ushers, and nothing in the code is tied to these names.

| Persona | Who | Wants | Pain today |
| --- | --- | --- | --- |
| Layla, moviegoer | 24, goes to the cinema with friends twice a month, books on her phone | See what’s on across cinemas, pick seats together, pay fast | One app per chain; a crash leaves her seats held against her |
| Karim, CineZone admin | Looks after CineZone’s cinema and movie data | Imported data that’s right, with cinema names and map pins he can fix, and movies he can add or hide; one short message after each import that says only what needs him | Fixing the same thing again after every import, and hearing about problems only from moviegoers |
| Nour, usher | Checks tickets at the screen entrance | Scan and know in a second if the ticket is for this screen and time | Paper stubs, reused screenshots of tickets |

## MVP scope

**In v1.0.0:**

- Accounts for moviegoers, admins and ushers, with a profile people can edit.
- Cinemas, their formats (Standard, IMAX, 4DX, Premium), movies and showtimes imported from elCinema.com every Wednesday, with posters and movie details from TMDB. Cinema names are changed to made-up ones; seat layouts come from our own templates per format.
- A light admin portal (web only): rename a cinema, move its map pin, add a movie from TMDB or hide one, cancel a showtime, switch a cinema to free seating. After each import, admins get one in-app message saying whether anything changed or needs review, with a review queue for what the import couldn’t settle and a system log of important events. Admin edits survive later imports.
- Movie-first booking: Now Showing poster grid, then movie, cinema, format, showtime, seats, pay.
- Cinema-first booking: cinema locator (map, list sorted by distance, search), then cinema, movie, format, showtime, seats, pay.
- Seat holds of up to 6 seats for 10 minutes, with a Complete your booking prompt that resumes your own hold after a crash, a closed app or a declined payment. Cinemas with free seating sell a number of places instead, with the same holds, resume and tickets.
- Checkout through a payment provider interface (a mock provider now, Paymob test mode if sandbox access comes through), QR tickets.
- A Your Tickets tab with in-progress, upcoming and past bookings, upcoming tickets readable offline.
- A link for each ticket in a booking, so a friend can get in on their own without an account.
- A notice on the first visit that CineZone is a demo and sells no real tickets.
- Notifications for sign-up, booking confirmation and showtime cancellation, by email (sent to a demo inbox in v1.0) and in a Messages screen in the app, through channel interfaces ready for SMS or WhatsApp later.
- Usher scan at the screen entrance.
- iOS, Android and web from one Expo codebase, with credits to elCinema.com and TMDB in the About screen.

**Out of scope for v1.0.0:**

- Concessions pre-order to skip the snack queue (first candidate for v1.1), loyalty points, gift cards, promo codes.
- Real money, refunds to cards, payouts to cinemas.
- Admin editing of screens, formats and seat layouts, an import dashboard beyond the run message, review queue and system log, a seat layout editor.
- Reviews, trailers, recommendations, push notifications.
- Signing up and signing in with a phone number, which needs paid SMS or a WhatsApp business account to verify numbers.
- Arabic and right-to-left layout.

## Domain model

| Entity | Holds | Owned by |
| --- | --- | --- |
| Cinema | Display name, source name, area, city, address, location (latitude and longitude), source ID | Catalog |
| Screen | Number, format, seating mode (reserved or free), capacity, seat layout from a template: rows, seat numbers, seat type (standard, premium recliner, couple, wheelchair space), aisle gaps | Catalog |
| Movie | Title, poster, plot, runtime, age rating, genres, language, TMDB ID, hidden flag | Catalog |
| Showtime | Movie, cinema, screen, format, seating mode, start and end time, price per seat type, status, source ID | Catalog |
| Admin override | Which fields of a cinema or movie an admin has set, so imports leave them alone | Catalog |
| Import run | Source, start and end time, items added, updated and skipped, errors, outcome (no changes, updated, needs review) | Ingestion |
| Seat inventory | Every seat of one showtime with its state: free, held, sold; for free seating, a count of places left | Booking |
| Hold | User, showtime, seats (or a number of places), expiresAt, status (active, converted, released, expired) | Booking |
| Order and payment | Hold, total, provider, provider transaction ID, status | Booking |
| Ticket and check-in | One ticket per seat or place with a signed QR code; time of scan and usher | Booking |
| Review item | Problem kind, import run, the showtime, cinema or movie it is about, status (open, resolved, dismissed), the admin’s decision, who and when | Catalog |
| System log entry | Time, service, kind, summary, who, request ID, whether it raised an admin alert; append-only | Notification |

**Business rules:**

- A showtime ends at its start time plus the movie’s runtime plus 20 minutes of cleaning; showtimes on the same screen can’t overlap. A screen shows many different movies through the day, so a showtime is always its own screen, movie, start and end, and holds, tickets and prices hang off the showtime, never off the screen or the movie alone. If a movie’s runtime is unknown, 150 minutes is assumed and the showtime goes to the review queue.
- Each imported showtime goes on a free screen of its format; if none is free, it isn’t bookable and goes to the review queue. An import never cancels a showtime that has tickets; it goes to the review queue instead.
- A field an admin has edited (a cinema’s name or pin, a movie’s hidden flag) is never overwritten by an import.
- A cinema’s formats are whatever its screens offer; the app only shows formats that have a showtime.
- One active hold per user at a time, up to 6 seats or places, for 10 minutes. Each screen is either reserved seating or free seating; free seating sells places up to the screen’s capacity with the same hold, expiry and resume rules, and a showtime keeps its mode once it has a hold or a ticket.
- A ticket admits once, only at its own screen, from 30 minutes before the start until the showtime ends. A free-seating ticket admits one person, with no seat number.
- Prices per seat type come from our own price table per format, since elCinema’s listings may not include them (to confirm in the spike).
