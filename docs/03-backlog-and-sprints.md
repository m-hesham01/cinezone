## Prioritised backlog

Ranked top to bottom, estimated in story points (1, 2, 3, 5): 123 points of Must and Should work. The plan assumes about 12 to 14 points per 2-day sprint; the first two sprints will show whether that holds. S1 is the fullest at 21, because sign-up needs the first slice of email sending, and the staging deploy, profiles and password reset moved there.

| Rank | ID | Story | Priority | Points | Sprint |
| --- | --- | --- | --- | --- | --- |
| 1 | EN-01 | Walking skeleton | Must | 2 | S0 |
| 2 | EN-07 | Security baseline | Must | 3 | S0 |
| 3 | EN-02 | Messaging foundation | Must | 5 | S1 |
| 4 | US-01 | Register, with email confirmation | Must | 5 | S1 |
| 5 | US-02 | Sign in, stay signed in and sign out | Must | 3 | S1 |
| 6 | US-30 | Reset a forgotten password | Must | 2 | S1 |
| 7 | US-31 | Set up my profile | Must | 3 | S1 |
| 8 | US-03 | Roles and permissions at every layer | Must | 2 | S1 |
| 9 | EN-08 | Staging deploy | Must | 1 | S1 |
| 10 | SP-01 | Import spike | Must | 1 | S2 |
| 11 | EN-06 | Seat templates, seed file and dummy users | Must | 3 | S2 |
| 12 | US-21 | Import from elCinema | Must | 5 | S2 |
| 13 | US-22 | Movie details from TMDB | Must | 2 | S2 |
| 14 | US-04 | Place showtimes on screens | Must | 3 | S2 |
| 15 | US-06 | Now Showing | Must | 2 | S3 |
| 16 | US-33 | Demo notice on the home page | Should | 1 | S3 |
| 17 | US-07 | Movie-first booking | Must | 3 | S3 |
| 18 | US-09 | Cinema-first booking | Must | 2 | S3 |
| 19 | US-08 | Cinema locator | Must | 5 | S3 |
| 20 | US-10 | Seat map | Must | 3 | S4 |
| 21 | US-11 | Hold seats | Must | 5 | S4 |
| 22 | US-12 | Holds expire | Must | 3 | S4 |
| 23 | US-13 | Resume my booking | Must | 3 | S4 |
| 24 | US-14 | Change or release seats | Should | 1 | S5 |
| 25 | EN-05 | Seat contention load test | Should | 2 | S5 |
| 26 | US-16 | Pay for held seats | Must | 5 | S5 |
| 27 | US-17 | QR tickets | Must | 3 | S5 |
| 28 | US-18 | Your Tickets tab | Must | 3 | S5 |
| 29 | US-19 | Booking confirmation by email and in-app | Must | 1 | S6 |
| 30 | US-25 | Messages screen | Must | 2 | S6 |
| 31 | US-23 | Admin edits survive imports | Must | 3 | S6 |
| 32 | US-05 | Cancel a showtime | Should | 3 | S6 |
| 33 | US-20 | Scan at the screen entrance | Must | 3 | S6 |
| 34 | US-32 | Change my email or password | Must | 3 | S6 |
| 35 | US-26 | Import result for the admin | Must | 3 | S7 |
| 36 | US-27 | Review queue for import problems | Must | 3 | S7 |
| 37 | EN-04 | Rate limiting and sign-in lockout | Must | 3 | S7 |
| 38 | US-29 | Free seating | Should | 5 | S7 |
| 39 | US-28 | System log and admin alerts | Should | 3 | S8 |
| 40 | US-34 | Send a friend their ticket | Should | 5 | S8 |
| 41 | US-24 | Add or hide a movie | Should | 2 | S8 |
| 42 | EN-03 | Observability | Should | 3 | S8 |
| 43 | US-15 | Live seat updates | Could | 3 | Buffer |

## Micro-sprint plan

The plan runs 9 sprints over 17 working days, with Day 18 as buffer. Day 1 is Dec 29, 2026. Days count the days you work on CineZone, not calendar dates, so a lighter or missed day moves the next days along without breaking a sprint. Each sprint ends with something deployed to staging, so the repo grows a few PRs at a time.

| Sprint | Days | Goal | Stories | Demo at the end |
| --- | --- | --- | --- | --- |
| S0 | Day 1 | A green pipeline and a deployable skeleton, secure from the first commit | EN-01, EN-07 | Expo app shows the gateway’s health check; CI green on the first PR with security scanning; generic errors and security headers in place |
| S1 | Days 2 to 3 | People can sign up and sign in safely, with roles checked at every layer | EN-02, US-01, US-02, US-30, US-31, US-03, EN-08 | Register, confirm and fill in a profile on a phone and on web; an unknown email leads to registering and a known one to signing in; a forgotten password is reset by email; admin routes answer 404 even when the gateway is skipped |
| S2 | Days 4 to 5 | Real cinemas, movies and showtimes flow in | SP-01, EN-06, US-21, US-22, US-04 | The import runs against elCinema and TMDB; showtimes land on screens; a rerun creates no duplicates |
| S3 | Days 6 to 7 | Find a movie or a cinema | US-06, US-33, US-07, US-09, US-08 | A first visit opens with the demo notice; poster grid down to a showtime; map and nearest-first list down to a cinema’s showtimes |
| S4 | Days 8 to 9 | Seats are held fairly and never lock out their holder | US-10, US-11, US-12, US-13 | Two phones race for one seat; the app is closed mid-booking and resumed; a hold expires live |
| S5 | Days 10 to 11 | People pay and get tickets | US-14, EN-05, US-16, US-17, US-18 | Full purchase through the mock provider’s signed webhook, QR tickets offline; the load test shows zero double bookings |
| S6 | Days 12 to 13 | Messages, admin and entry | US-19, US-25, US-23, US-05, US-20, US-32 | Confirmation in the demo inbox and the Messages screen; a renamed cinema survives a rerun; a cancelled showtime notifies holders; usher scan |
| S7 | Days 14 to 15 | Admins hear only what matters from each import, and free-seating cinemas can sell places | US-26, US-27, EN-04, US-29 | A Wednesday run ends in one admin message; a clashing third IMAX showtime lands in the review queue and gets placed by hand; a free-seating showtime sells 3 places with no seat map and never oversells; repeated failed sign-ins are locked out |
| S8 | Days 16 to 17 | Ready for the public | US-28, US-34, US-24, EN-03 | One ticket of a booking opens from a link without an account, and the old QR code stops working; the system log shows an import run; add and hide a movie; logs and metrics across services; ZAP scan clean; v1.0.0 tagged and on production |

**Schedule decided:** the full plan, quality over speed, now about 17 days with the import, admin alerts, free seating and ticket links. If a sprint slips, the first items to move to the buffer are the locator’s map (keeping list and search), showtime cancellation, observability, the system log and free seating (the seating mode stays in the data model, so adding it later breaks nothing).

**Ceremonies, sized for one developer:**

- **Planning (15 minutes, sprint start):** pull stories from the board, confirm each is Ready, write the sprint goal on the milestone.
- **Daily note (5 minutes):** a short entry in docs/devlog.md: done, next, blocked. Doubles as portfolio evidence.
- **Review (15 minutes, sprint end):** record a short demo GIF for the PR or release notes.
- **Retro (10 minutes):** 3 lines in docs/retros, plus one action for the next sprint.

**If a sprint runs over:** finish and merge what is Done, move unfinished stories to the next sprint, and drop Could items first, then Should items. Must items never move past S7.
