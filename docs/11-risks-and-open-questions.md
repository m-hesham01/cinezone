## Risks and open questions

**Risks:**

- **Kafka setup eats time:** start Kafka in docker-compose on Day 1 and build the messaging package in S1, before any feature needs it.
- **elCinema changes its pages or lacks a field:** the spike on Day 4 maps what’s there before any code; adapter tests catch layout changes; a failed run leaves the last good data in place and the seed file covers demos. elCinema doesn’t say which cinemas use free seating, so the admin sets it, and a wrong mode is one switch to fix before any ticket is sold.
- **Frontend is the least practised skill, and the seat map is the hardest screen:** build the seat map from simple pressable squares in a grid first, polish later, and keep one component library throughout.
- **The map inside a WebView on mobile:** spike it for an hour early in S3; if it fights back, ship the nearest-first list and search on mobile and keep the map on web.
- **Pipeline gets slow:** run integration tests only for affected services and keep the full acceptance run under 10 minutes.
- **Free VM reclaimed or out of memory:** keep the whole stack under the VM’s RAM with Compose memory limits, and keep a one-command rebuild of the VM in infra so a reclaimed VM costs an hour, not a day.
- **Scope creep:** concessions and other Could items stay out until every Must item is Done.

**Open questions:** new ones go here as they come up during the sprints.

- **One QR code per booking, or one per ticket?** To settle before US-17 is built in S5. US-17 gives every seat its own QR code, while US-34 starts from one QR code for the whole booking that single tickets are taken out of. The answer shapes US-17, US-18, US-20 and the free-seating tickets in US-29.

**Decided:**

- Admins and ushers are created by a script that fills the database with hundreds of dummy users across the three roles, not by an admin screen.
- The live demo is public, with no password in front of it: it is linked from Mohamed’s GitHub and portfolio so recruiters can open and use it. A notice on their first visit says it is a demo, and closing it is all it takes to go on (US-33). They browse freely and book with ready-made moviegoer accounts from that script, listed in the README. Email stays in Mailpit for v1.0.0; sign-up with real email, possibly through Resend, is for a later release.
- The home page is the first thing everyone sees, on the web and after the launch screen on phones: movies and showtimes, signed in or not. Guests can look at everything, and are only asked to sign in when they do something that needs an account, such as holding seats. Until movies arrive in S3, the first page is sign-in with a link to create an account (US-02).
- Accounts start with an email. Signing up or in with a phone number comes after v1.0.0, because verifying numbers by SMS costs money and WhatsApp needs a business account. Until then a phone number is an optional, unverified contact detail (US-31).
- Product: CineZone, a cinema booking app with reserved seats, and free seating where a cinema uses it, across Egyptian cinemas, shown under made-up names, with Standard, IMAX, 4DX and Premium screens.
- Data: cinemas, formats, movies and showtimes imported from elCinema.com every Wednesday (11:00 and 17:00 Cairo time, plus a Sunday showtimes refresh), movie details from TMDB, through a swappable source adapter; a light admin portal to rename cinemas, move pins, add or hide movies, cancel showtimes and set free seating; admins get one message per import run, a review queue for what it couldn’t settle, and a system log.
- Notifications: channel interfaces following SOLID, with email (to a demo inbox in v1.0) and in-app messages now, open to SMS and WhatsApp later without changing Booking.
- Schedule: the full plan, 9 sprints over 17 days, Day 18 as buffer.
- Deployment is Docker Compose on Oracle Cloud’s free VM, with k3s as a later release, at no cost.
- Payments go through a provider interface: a mock provider that mimics Paymob’s signed webhook for v1.0.0, and the Paymob test-mode adapter if sandbox access comes through. Stripe isn’t available in Egypt.
- The cinema map uses Leaflet with OpenStreetMap tiles, at no cost and with no key; Google Maps is out because it needs a billing account.
- Usher scan at the screen entrance (US-20) stays in v1.0.0, and so does free seating (US-29). Ticket links for friends (US-34) are in v1.0.0 too.
- Concessions pre-order is a v1.1 candidate, not v1.0.0.
- Day 1 is Tuesday, December 29, 2026; days are counted as working days because the schedule is flexible.
