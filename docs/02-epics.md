## Epics and user stories

Each story becomes one GitHub issue, and each Given/When/Then scenario becomes one Cucumber acceptance test that runs in CI against the full stack. Cinema and movie names below are made up, and the people are example users.

A scenario sits with the story that makes it testable, so every story can be finished in its own sprint.

### E1 Accounts and access

Security runs through every story in this plan, not only sign-up and sign-in: the Security section sets the controls, and each epic’s scenarios include the checks that apply to it.

**US-01 Register.** As a moviegoer, I want to create an account with email and password and confirm my email, so that my tickets are saved to me.

```gherkin
Scenario: New moviegoer registers
  Given no account exists for "layla@example.com"
  When she registers with a valid password
  Then she sees "Check your email to finish signing up"
  And a 6-digit code reaches her inbox
  And her password is stored only as an argon2id hash

Scenario: Registering an email that already has an account
  Given Layla has an account with a confirmed email
  When someone registers with that email
  Then they are taken to sign in, with the email filled in and editable
  And no second account is created

Scenario: The emailed code confirms her email once
  Given Layla has signed up and been emailed a 6-digit code
  When she enters it within 10 minutes
  Then her email is confirmed and she is signed in
  And the code doesn't work again

Scenario: Too many wrong codes
  Given Layla has signed up and been emailed a 6-digit code
  When a wrong code is entered 5 times
  Then the code stops working and a new one is emailed
  And an email gets at most 5 codes an hour

Scenario: Waiting before asking for another code
  Given Layla was emailed a code less than a minute ago
  When she looks at the "Resend code" button
  Then it can't be used yet, and counts down to when it can

Scenario: A stranger can't slip their password into her account
  Given Layla has signed up and been emailed a 6-digit code
  And someone else signed up with her email since
  When she enters the newest code
  Then her email isn't confirmed, and she is told to get a new code
```

This story also brings the first slice of the Notification service: the Dispatcher, EmailChannel and SmtpEmailSender, sending to Mailpit. US-19 builds on it.

**US-02 Sign in and stay signed in.** As a user, I want to stay signed in on my phone so that I don’t log in before every booking. Signing in is the first screen, with “Not a user? Register instead”.

```gherkin
Scenario: Access token refresh
  Given Layla signed in and her 15-minute access token has expired
  When the app calls the API with her refresh token
  Then she gets a new access token and a new refresh token
  And the old refresh token no longer works

Scenario: A stolen refresh token is reused
  Given Layla's refresh token was already used once
  When anyone presents it again
  Then every session from that sign-in is revoked
  And the event is written to the audit log

Scenario: Signing in with an email that has no account
  Given no account exists for "layla@example.com"
  When she signs in with that email
  Then she is taken to register, with the email filled in
  And she sees that it looks like she doesn't have an account yet

Scenario: Signing in with a wrong password
  When someone signs in with a wrong password for a real account
  Then they see "Invalid email or password"

Scenario: Signing in before confirming the email
  Given Layla has signed up but not entered her code
  When she signs in with the right password
  Then she is emailed a new code and asked for it

Scenario: Staying signed in
  Given Layla signed in months ago and didn't sign out
  When she opens the app
  Then she is still signed in

Scenario: Signing in on a shared computer
  Given Layla unticked "Keep me signed in" when she signed in
  When she closes the browser, or stays away for a day
  Then she has to sign in again

Scenario: Signing out ends the session
  Given Layla is signed in on her phone
  When she signs out
  Then that session's refresh token no longer works
  And her sessions on other devices stay signed in
```

**US-31 Set up my profile.** As a moviegoer, I want to add my details after my first sign-in, and edit them later, so that CineZone knows who I am.

```gherkin
Scenario: The first sign-in leads to the profile
  Given Layla has confirmed her email and has no profile yet
  When she signs in for the first time
  Then she is asked for her full name
  And she can add a phone number, an address and a date of birth, or leave them empty

Scenario: The profile can wait
  Given Layla is on the profile screen after her first sign-in
  When she skips it
  Then she reaches the home page and can fill it in later

Scenario Outline: A phone number has to be a real one
  Given Layla is on the profile screen with Egypt as the country
  When she types "<typed>" as her phone number and leaves the field
  Then the field holds "<kept>"
  And she sees "Please enter a valid phone number"

  Examples:
    | typed | kept |
    | 123   | 123  |
    | 12ab3 | 123  |

Scenario: The service checks the phone number too
  When a profile is sent straight to the API with the phone number "123"
  Then it is refused with a generic 400 and nothing is saved

Scenario: A date of birth has to be possible
  When Layla enters a date of birth in the future
  Then she sees "Please enter a valid date of birth"

Scenario: Editing the profile
  Given Layla has a profile
  When she changes her address
  Then the new address is saved and the rest stays the same

Scenario: A profile is private
  Given Layla is signed in
  When she asks for her profile
  Then she gets only her own, and no request can name another user's
```

The phone field has a country list with calling codes, starting on Egypt (+20). Each country’s own rules for length and prefixes come from `libphonenumber-js` (MIT, free), used by the app and Identity alike, and numbers are stored in international format, such as +201001234567. This proves a number is possible, not that it is hers.

The phone number is only a contact detail: it isn't verified, and nobody can sign in with it. Personal details stay in Identity's database and never go into events or logs.

**US-32 Change my email or password.** As a user, I want to change the email or password I sign in with, so that my account stays mine when they change.

```gherkin
Scenario: Changing the password
  Given Layla is signed in on two devices
  When she enters her current password and a new valid one
  Then only the new password works
  And her other device is signed out

Scenario: Changing the email
  Given Layla is signed in
  When she enters her password and a new email
  Then a link reaches the new email, and the old one is told about the change
  And she keeps signing in with the old email until she opens the link

Scenario: The new email is taken
  Given an account already exists for the new email
  When Layla asks to change to it
  Then she sees the same message as for a free one
  And nothing changes
```

**US-30 Reset a forgotten password.** As a user, I want to reset my password by email so that forgetting it doesn’t cost me my account. The sign-in screen has a “Forgot password?” link to a screen of its own.

```gherkin
Scenario: Asking for a code
  Given Layla typed her email on the sign-in screen
  When she follows "Forgot password?"
  Then a new screen asks for the email, with hers filled in to confirm or change
  And sending it emails her a 6-digit code

Scenario: Choosing a new password
  Given Layla has been emailed a code
  When she enters it with a new password
  Then she is signed in
  And only the new password works
  And every session she had is over
  And the code no longer works

Scenario: Guessing the code
  Given Layla has been emailed a code
  When someone enters a wrong code 5 times
  Then that code stops working and she is emailed a new one
  And her password stays the same

Scenario: Resetting for an email that has no account
  When someone asks for a code for an email that has no account
  Then they are taken to register, with the email filled in
```

**US-03 Roles and permissions.** As the product owner, I want three fixed roles (moviegoer, usher, admin) mapped to permissions and checked at every layer, so that one missed check never exposes anything. The map and the layers are set out under Security.

```gherkin
Scenario: Admin routes don't exist for anyone else
  Given Layla is signed in as a moviegoer
  When she calls any admin endpoint
  Then she gets 404 with exactly the same body as a route that doesn't exist

Scenario: A service checks again even if the gateway is skipped
  Given a moviegoer's valid token
  When a request to an admin-only route reaches a service directly, without the gateway
  Then the service checks the token and the permission itself
  And answers 404 without changing anything

Scenario: The app only shows what a role can use
  Given Layla is a moviegoer
  When she opens the app
  Then no admin or usher screens, tabs or links appear

Scenario: A service can only reach its own data
  Given the notification service's database user
  When it tries to read the identity database
  Then MongoDB refuses the read

Scenario: Every route declares a permission
  Given a new endpoint is added without a permission
  When CI runs
  Then the build fails
```

No real admin route exists yet in S1, so the admin scenarios run in CI against a probe route that is registered only in test builds. From US-21 on they run against real admin routes. The ownership and cinema checks sit with the stories that bring the data: US-11 for holds, US-17 for tickets and US-20 for ushers.

This story starts the dummy-user script with a few users per role, which is how admins and ushers are created in v1.0. EN-06 grows it to hundreds.

**EN-07 Security baseline.** As the product owner, I want the same protections on every service from the first sprint, so that no endpoint is ever shipped unguarded.

```gherkin
Scenario: Query operators in a request are refused
  When any endpoint that takes input receives {"$ne": null} where it expects text
  Then the request fails validation with a generic 400
  And no database query runs with that value

Scenario: Server errors give nothing away
  Given a service throws an unexpected error
  When the response reaches the caller
  Then it holds only a generic message and the request ID
  And no stack trace, library version or internal host name

Scenario: Security headers on every response
  When any API response is served
  Then it carries HSTS, a content security policy, nosniff and frame protection
  And no X-Powered-By header
```

### E2 Showtimes

**US-04 Place showtimes on screens.** As an admin, I want each imported showtime on a free screen of the right format so that it gets a real seat map.

```gherkin
Scenario: Showtime placed on a free screen of its format
  Given "Nile Cinema Zamalek" has two IMAX screens and Screen 3 is busy at 19:00
  When the import brings a 19:00 IMAX showtime of "The Last Pharaoh"
  Then it is placed on the other IMAX screen
  And a ShowtimeScheduled event is published

Scenario: One screen shows different movies through the day
  Given "Delta Screens Maadi" has one Standard screen
  When the import brings "The Shining" at 12:00 and "The Last Pharaoh" at 19:00, both in Standard
  Then both are placed on that screen as two separate showtimes
  And each showtime has its own seat inventory, holds and tickets

Scenario: Showtimes on one screen can't overlap
  Given Screen 1 shows a 150-minute movie at 12:00, so it is busy until 14:50 with cleaning
  When the import brings another Standard showtime at 14:30 at the same cinema
  Then it is not placed on Screen 1

Scenario: No screen fits
  Given every IMAX screen at "Nile Cinema Zamalek" is busy at 21:00
  When the import brings another 21:00 IMAX showtime
  Then that showtime is not bookable
  And an open review item is recorded for it
```

Catalog records review items from this story on, for US-21 and US-22 too. US-26 counts them in the run’s message, and US-27 adds the queue where an admin works through them.

**US-05 Cancel a showtime.** As an admin, I want to cancel a showtime so that ticket holders are told before they travel. (Should)

```gherkin
Scenario: Cancelling notifies every ticket holder
  Given the 21:00 IMAX showing has 3 confirmed bookings
  When Karim cancels it
  Then all 3 bookings become cancelled
  And each ticket holder gets a cancellation email
  And the showtime no longer accepts holds

Scenario: Only an admin can cancel, even without the gateway
  Given a moviegoer's valid token
  When a request to cancel a showtime reaches the catalog service directly
  Then it answers 404 and the showtime is unchanged
```

### E3 Discovery

**US-06 Now Showing.** As a moviegoer, I want a grid of posters of everything showing at partner cinemas so that I can pick a movie first.

```gherkin
Scenario: Only movies with upcoming showtimes appear
  Given "The Last Pharaoh" has showtimes this week and "Old Reel" has none
  When Layla opens the home tab
  Then she sees the poster and title of "The Last Pharaoh"
  And "Old Reel" is not shown
```

**US-33 Demo notice.** As a visitor, I want to be told straight away that CineZone is a demo, so that I don’t try to book a real ticket. It opens over the home page, and nothing behind it responds until it is closed. (Should)

```gherkin
Scenario: First visit
  Given someone opens CineZone on this device for the first time
  When the home page appears
  Then a notice over it says this is a portfolio project and that no real tickets are sold
  And it welcomes recruiters, and links to Mohamed's portfolio and to the README on GitHub
  And the page behind it doesn't respond until they close it

Scenario: Already seen
  Given someone closed the notice
  When they open CineZone again on the same device
  Then the home page appears without it
```

Draft wording, to polish when it is built: “This is a demo. If you’re a recruiter who came from my portfolio, you’re in the right place, so feel free to close this. If you were hoping to book a movie ticket, sorry to disappoint you: CineZone is a personal project and sells no real tickets. You’re welcome to see more of my work, or read how this was built.” The README has to be presentable before v1.0.0, because the notice links to it.

**US-07 Movie-first booking.** As a moviegoer, after picking a movie I want to choose a cinema, then a format offered there, then a showtime.

```gherkin
Scenario: Only formats the cinema offers for that movie
  Given "The Last Pharaoh" plays at Nile Cinema in IMAX and Standard
  And at Delta Screens in Standard only
  When Layla picks the movie and then Delta Screens
  Then she is offered Standard only
  And she sees only future, non-cancelled showtimes, sold-out ones marked
```

**US-08 Cinema locator.** As a moviegoer, I want to find cinemas on a map, in a list sorted by distance or by searching, so that I can pick one near me.

```gherkin
Scenario: Nearest cinemas first
  Given Layla allows location access and is in Zamalek
  When she opens the Cinemas tab
  Then the list starts with the closest cinema and shows each distance
  And each cinema has a pin on the map

Scenario: Location not allowed
  Given Layla denies location access
  When she opens the Cinemas tab
  Then she can pick a city and sees its cinemas by name

Scenario: Search by name or area
  When Layla searches "maadi"
  Then she sees "Delta Screens Maadi"
```

**US-09 Cinema-first booking.** As a moviegoer, after picking a cinema I want to see its movies, then pick a movie, a format and a showtime.

### E4 Seats and holds

**US-10 Seat map.** As a moviegoer, I want to see the screen’s layout with seat types, prices and which seats are free, so that I pick good seats.

**US-11 Hold seats.** As a moviegoer, I want to hold up to 6 seats for 10 minutes so that nobody takes them while I pay.

```gherkin
Scenario: Two people race for the same seat
  Given seat G-7 for the 21:00 IMAX showing is free
  When Layla and Omar request a hold on G-7 at the same moment
  Then exactly one hold succeeds
  And the other request fails with 409 "seat unavailable"

Scenario: Hold limit
  Given Layla holds 6 seats for a showtime
  When she tries to hold one more
  Then the request fails with 422 and she still holds 6

Scenario: Other people's holds don't exist for you
  Given Omar has an active hold
  When Layla tries to change or release Omar's hold by its ID
  Then she gets 404, the same as for an ID that was never used
  And Omar's hold is unchanged
```

**US-12 Holds expire.** As a cinema, I want unpaid holds to release on their own so that seats go back on sale.

```gherkin
Scenario: Unpaid hold expires
  Given Layla holds G-7 and does not pay
  When 10 minutes pass
  Then G-7 is free again within 60 seconds
  And a HoldExpired event is published
```

**US-13 Resume my booking.** As a moviegoer, I want to pick up my own booking after a crash, a closed app or a declined payment, so that my own hold never locks me out.

```gherkin
Scenario: App closed mid-booking
  Given Layla holds G-7 and G-8 for the 21:00 IMAX showing with 6 minutes left
  When she reopens the app
  Then she sees "Complete your booking" with the movie, seats and time left
  And tapping it opens checkout with G-7 and G-8 still hers

Scenario: Her own seats show as hers
  Given Layla holds G-7
  When she opens that showtime's seat map
  Then G-7 shows as selected by her, not as taken

Scenario: Declined payment keeps her seats
  Given Layla's payment for G-7 was declined
  Then she is back at checkout with G-7 held and the same countdown
  And she can pay again until the hold expires

Scenario: One booking at a time
  Given Layla holds seats for one showtime
  When she tries to hold seats for another showtime
  Then she is asked to complete or release the first booking
```

**US-14 Change or release seats.** As a moviegoer, I want to swap or drop seats in my hold without waiting for it to expire. (Should)

**US-15 Live seat updates.** As a moviegoer, I want seats to change colour as others take them, without refreshing. (Could)

**US-29 Free seating.** As a moviegoer at a cinema with free seating, I want to book a number of places instead of picking seats, so that I can still book ahead and just come early for a good seat. (Should)

```gherkin
Scenario: Booking places, not seats
  Given "Lotus Cinema Downtown" uses free seating and its 19:00 showtime has 50 places left
  When Layla opens that showtime
  Then she sees "Free seating, 50 places left" and picks how many, with no seat map
  And holding 3 places leaves 47 for everyone else for 10 minutes

Scenario: Never more tickets than places
  Given a free-seating showtime has 2 places left
  When Layla and Omar each try to hold 2 places at the same moment
  Then exactly one hold succeeds
  And the other request fails with 409 "not enough places"

Scenario: Same hold and resume rules as reserved seats
  Given Layla holds 3 places and closes the app
  When she reopens it within 10 minutes
  Then she sees "Complete your booking" with 3 places and the time left
  And an unpaid hold gives its places back when it expires

Scenario: Free-seating tickets at the door
  Given Layla bought 3 places for that showtime
  Then she has 3 QR tickets marked "Free seating"
  And each admits one person once, at that showtime's screen

Scenario: The admin sets the seating mode
  Given an imported cinema uses free seating
  When Karim switches it to free seating in the admin portal
  Then its new showtimes sell places up to each screen's capacity
  And the next import keeps the setting
  And showtimes that already have holds or tickets keep the mode they had
```

### E5 Checkout and tickets

**US-16 Pay for held seats.** As a moviegoer, I want to pay for my held seats so that they become mine. Payment goes through the provider’s page, and the booking is confirmed only by the provider’s signed webhook, never by the app.

```gherkin
Scenario: Successful payment confirms the booking
  Given Layla holds G-7 and G-8 and starts checkout
  When the payment provider sends a signed webhook saying the payment succeeded
  Then her booking is confirmed and both seats show as sold
  And a BookingConfirmed event is published

Scenario: The same webhook arrives twice
  Given Layla's booking was confirmed by a webhook
  When the provider sends the same webhook again
  Then nothing changes and only one set of tickets exists

Scenario: Forged webhook is rejected
  Given Layla holds G-7
  When a webhook arrives with a signature that does not match
  Then the request fails with 401 and the booking is not confirmed

Scenario: Payment succeeds after the hold expired
  Given Layla's hold on G-7 expired and G-7 was then sold to Omar
  When the provider's signed webhook for Layla's payment arrives
  Then her payment is voided through the provider and no ticket is issued
  And a PaymentVoided event is published
  And she gets an email that the seats were released and the payment voided
  And if G-7 had still been free, it would have been booked for her instead
```

From US-19 on, the same message also appears in her Messages screen.

**US-17 QR tickets.** As a moviegoer, I want one QR ticket per seat so that each friend can get in.

```gherkin
Scenario: One ticket per seat
  Given Layla's booking for G-7 and G-8 is confirmed
  When she opens it
  Then she sees two tickets, each with its own signed QR code

Scenario: Other people's tickets don't exist for you
  Given Omar has a ticket
  When Layla lists her tickets or tries Omar's ticket ID anywhere the API takes one
  Then nothing of Omar's is returned
  And his ticket ID answers 404, the same as an ID that was never used
```

**US-18 Your Tickets tab.** As a moviegoer, I want in-progress, upcoming and past bookings in one tab, with upcoming tickets readable offline.

```gherkin
Scenario: In-progress booking listed
  Given Layla holds G-7 with 4 minutes left
  When she opens Your Tickets
  Then the booking is listed as in progress with a countdown and a button to complete it

Scenario: Tickets without signal
  Given Layla has a confirmed booking for tonight
  When her phone is offline and she opens Your Tickets
  Then the QR codes still show
```

### E6 Notifications

**US-19 Booking confirmation.** As a moviegoer, I want my tickets by email and in the app’s Messages screen so that I have a backup.

```gherkin
Scenario: Confirmation on every channel
  Given Layla's booking was just confirmed
  When the notification service handles BookingConfirmed
  Then one email with her tickets reaches the demo inbox within 10 seconds
  And the same confirmation appears in her Messages screen
  And handling the same event twice sends nothing new

Scenario: A failing channel doesn't block the others
  Given the email channel is down
  When Layla's booking is confirmed
  Then the in-app message is still delivered
  And the email is retried and recorded as pending
```

**US-25 Messages screen.** As a moviegoer, I want one screen with every message CineZone sent me, including email copies, so that I can find a confirmation without leaving the app. It doubles as the demo inbox. Emails that carry a confirmation code or reset link are the one exception: they are never copied here.

### E7 Entry

**US-20 Scan at the screen entrance.** As an usher, I want to scan a QR code and see whether it admits to this screen now, so that each ticket gets in once.

```gherkin
Scenario: A ticket works once
  Given Layla's ticket for G-7, Screen 3, 21:00 is valid and unused
  When Nour scans it at Screen 3 at 20:50
  Then the app shows "Valid, seat G-7"
  And scanning it again shows "Already used" with the first scan time

Scenario: Wrong screen
  When Nour scans that ticket at Screen 5
  Then the app shows "This ticket is for Screen 3"

Scenario: Ushers only scan at their own cinema
  Given Nour is an usher at "Nile Cinema Zamalek"
  When she scans a ticket for another cinema
  Then the app shows "Not valid here" and nothing else about the ticket
```

**US-34 Send a friend their ticket.** As a moviegoer who booked for a group, I want to send a friend a link to their own ticket, so that someone running late can get in without me leaving a printed ticket with the usher. (Should)

```gherkin
Scenario: A friend opens their ticket
  Given Layla has a confirmed booking for 6 people
  When she takes the link for one ticket and Omar opens it in a browser, without an account
  Then he sees the movie, the cinema, the showtime and a QR code in the middle that admits one person
  And nothing about Layla or the other tickets

Scenario: The booking's own QR code after splitting
  Given Layla took one ticket out of her booking for 6
  When she opens the booking
  Then it shows a new QR code that admits the other 5

Scenario: A screenshot from before the split
  Given Layla took a screenshot of the QR code for all 6 before splitting
  When Nour scans the screenshot
  Then nobody is admitted
  And Nour's app says the booking was split, and to ask for the new QR code in the CineZone app

Scenario: A link that doesn't exist
  When someone opens a made-up ticket link
  Then they see the same "not found" page as for any other address
```

Layla never has to say who gets which ticket: she takes a link per ticket and sends it however she likes. Anyone with the link can use the ticket, so links are long and random and kept out of search engines. The details are designed just before the story is built, starting with the open question about it in docs/11.

### E9 Data import and admin

**US-21 Import from elCinema.** As an admin, I want cinemas, their formats, movies and showtimes imported from elCinema.com every Wednesday so that CineZone shows what’s really on in Egypt.

```gherkin
Scenario: New showtimes are imported
  Given elCinema lists a showtime that CineZone doesn't have yet
  When the import runs
  Then the showtime appears in CineZone with its format
  And running the import again creates no duplicate

Scenario: One broken page doesn't stop the run
  Given elCinema's page for one cinema can't be read
  When the import runs
  Then every other cinema is still imported
  And the run is recorded as partial, naming the cinema that failed
```

**US-22 Movie details from TMDB.** As a moviegoer, I want a poster, plot and running time for every movie so that the poster grid looks like a real app.

```gherkin
Scenario: Movie matched on TMDB
  Given the import brought "The Last Pharaoh" (2026)
  When movie details are fetched
  Then its poster, plot and running time come from TMDB

Scenario: No match on TMDB
  Given an imported movie has no match on TMDB
  When movie details are fetched
  Then it shows a placeholder poster and is flagged for the admin
```

**US-23 Admin edits survive imports.** As an admin, I want to rename a cinema and move its map pin and keep those changes after the next import.

```gherkin
Scenario: Fake name and fixed pin stay
  Given Karim renamed an imported cinema to "Nile Cinema Zamalek" and moved its pin
  When the import runs again
  Then the name and pin stay as Karim set them
  And other fields of that cinema still update from the import
```

**US-24 Add or hide a movie.** As an admin, I want to add a movie by searching TMDB, or hide one, so that the Now Showing grid shows what I want. (Should)

```gherkin
Scenario: Hidden movie stays hidden
  Given Karim hid a movie
  When the import brings it again
  Then it stays out of Now Showing
```

### E10 Admin alerts and system log

Admins hear about what needs them, not about every action: one message per import run, and an alert for only a short list of other events. Everything else goes to the system log, where an admin can look it up.

**US-26 Import result for the admin.** As an admin, I want one in-app message after each import run that tells me how it went, so that I know whether anything needs me without reading every change.

```gherkin
Scenario: Nothing changed
  Given the Wednesday 11:00 run finds the same cinemas, movies and showtimes as last week
  When the run ends
  Then each admin gets one message: "Wednesday import: no changes since the last run"

Scenario: Updated with no problems
  Given the run adds 40 showtimes and updates 6 movies, and every showtime finds a screen
  When the run ends
  Then each admin gets one message with those counts and "nothing to review"

Scenario: Some items need review
  Given the run brings a third 21:00 IMAX showtime at "Nile Cinema Zamalek", which has two IMAX screens
  When the run ends
  Then each admin gets one message saying 1 item needs review, with a link to the review queue
  And no separate message is sent for that item

Scenario: The run fails
  Given elCinema can't be reached at all
  When the run gives up after its retries
  Then each admin gets one message that the run failed and the last good data is still live

Scenario: Only admins see it
  Given Layla is a moviegoer
  Then no import message appears in her Messages screen
```

**US-27 Review queue for import problems.** As an admin, I want everything an import couldn’t settle on its own in one list, so that I can fix each problem once. Items in v1.0: a showtime with no free screen of its format, a movie with no match on TMDB, a cinema page that couldn’t be read, a format with no screen template, and a showtime that disappeared from elCinema but already has tickets sold.

```gherkin
Scenario: Placing a clashing showtime by hand
  Given the review queue holds the third 21:00 IMAX showtime at "Nile Cinema Zamalek"
  When Karim places it on Screen 5, which is free at that time
  Then the showtime becomes bookable and the item is resolved
  And placing it on a screen that is busy at that time is refused

Scenario: A showtime with sold tickets disappears from the source
  Given a showtime has 12 tickets sold
  When the next import no longer lists it
  Then it stays as it is and goes to the review queue for Karim to keep or cancel
  And it is never cancelled without an admin

Scenario: Resolved items stay resolved
  Given Karim dismissed an item for a movie with no TMDB match
  When the next import brings the same movie unchanged
  Then the item doesn't come back
  And it comes back only if the source data for that movie changes
```

**US-28 System log and admin alerts.** As an admin, I want a searchable log of important events and an alert only for the few that need action, so that I can trace what happened without being flooded. (Should) The log holds import runs, admin edits, showtime cancellations, review decisions and the security events from the audit log. Besides US-26’s import messages, only three things raise an alert: messages landing in a dead-letter topic, a refresh token being reused, and 10 or more sign-in lockouts within 15 minutes.

```gherkin
Scenario: Alerts are grouped, not repeated
  Given 30 messages land in booking.booking.v1.dlq within an hour
  Then each admin gets one alert for that topic in that hour, with the count

Scenario: Routine actions are logged, not alerted
  When Karim renames a cinema
  Then the system log records who, what, when and the request ID
  And no admin gets a message

Scenario: Finding what happened
  Given a week of log entries
  When Karim filters by "import" and last Wednesday
  Then he sees both Wednesday runs with their outcome and counts

Scenario: The log can't be edited
  When anyone, an admin included, tries to change or delete a log entry
  Then no route allows it, and the entry stays as written
```

### E8 Platform enablers

These have no end user, but each has acceptance criteria of its own.

- **EN-01 Walking skeleton:** monorepo, gateway and one service, the Expo app showing the gateway’s health, CI green, and acceptance and browser tests running against the full stack.
- **EN-08 Staging deploy:** every merge to main deploys the full stack to staging over HTTPS, followed by smoke tests and the acceptance suite. It also puts the web build online with its own content security policy and the same security headers, and starts the nightly OWASP ZAP scan. Split from EN-01 because the free Oracle VM wasn’t available on Day 1. Until it is done, stories finish without the staging check, and they are all checked there once it exists.
- **EN-02 Messaging foundation:** shared event envelope and schemas, transactional outbox, idempotent consumers, dead-letter topics. Audit events are published from S1; until US-28 stores them, scenarios that mention the audit log check system.audit.v1, which keeps its events long enough for US-28 to load them.
- **EN-03 Observability:** structured JSON logs, request IDs across services and Kafka, health and readiness endpoints, basic metrics.
- **EN-04 Rate limiting and sign-in lockout:** per user and per IP at the gateway, backed by Redis, with tighter limits and growing delays on sign-in, registration, password reset and hold creation.

  ```gherkin
  Scenario: Repeated failed sign-ins are slowed down
    Given 5 failed sign-ins for one account within 15 minutes
    When another attempt arrives
    Then it is delayed or refused with the same generic message
    And the lockout is written to the audit log
  ```

- **EN-05 Seat contention load test:** k6 script with 200 virtual users racing for 50 seats, asserting zero double bookings, plus a free-seating run where 200 users race for 50 places and no more than 50 tickets are sold.
- **EN-06 Seat templates and seed file:** a seat layout template per format, a price table per format, and a small seed file of cinemas, movies and showtimes used in tests and whenever the import can’t run. It also grows the dummy-user script from US-03 to hundreds of moviegoers, ushers and admins:
  - The counts per role are configurable, and running it again creates no duplicates.
  - It creates users through Identity’s own use cases, so passwords are hashed and UserRegistered is published as for any other user. Notification then knows who the admins are.
  - Users start with a confirmed email, on example.com addresses that belong to nobody.
  - Each usher belongs to a cinema from the seed file.
  - Passwords come from the environment’s secrets, never from the repo. The one exception is the demo moviegoer accounts, whose logins are published in the README on purpose.
- **SP-01 Import spike (half a day):** map elCinema’s pages and TMDB’s API to our model, list what’s missing, and record the result as an ADR before writing the importer.
