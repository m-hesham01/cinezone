# 0010: Emailed codes, honest answers and sessions that last

**Status:** accepted, January 1, 2027. Replaces [0006](0006-signing-up-again.md), and the parts of [0009](0009-sessions-and-tokens.md) on session length and unconfirmed emails.

## Context

The first design hid whether an email has an account, confirmed emails with a link, and ended a session after 7 days away. Mohamed decided that this costs people more than it protects: CineZone sells cinema seats and holds little about anyone. A link is also awkward on phones, where it opens a browser and not the app in Expo Go.

## Decision

- **Codes, not links.** Signing up emails a 6-digit code, typed into the same screen. It works once, for 10 minutes. After 5 wrong attempts it stops working and a new one is sent.
- **At most 5 codes an hour for one email,** however they are asked for. This keeps guessing hopeless, at 25 attempts an hour against a million codes, and keeps CineZone from flooding someone's inbox. The limit counts sign-ups too, or starting over would give fresh attempts.
- **A minute between codes.** The app's "Resend code" button counts down from 60 seconds after every code, so nobody floods their own inbox by tapping it. This is a courtesy and not a control: the hourly limit in Identity is what holds.
- **The password goes with the code.** The app still has it from the sign-up form, so nobody types it twice. If someone else signed up with the same email in between, the newest code belongs to their password, and confirming it would hand them the account. Identity refuses that, and sending a new code puts it right.
- **Codes are hashed with argon2id,** like passwords. There are only a million, so a fast hash would be undone in a moment.
- **Honest answers.** Signing in with an unknown email leads to signing up, and signing up with a known one leads to signing in, with the email filled in. A wrong password answers "Invalid email or password", the wording people know. Until an email is confirmed, a wrong password counts as having no account, because the account may be a stranger's and signing up replaces it. Nobody is emailed about a second sign-up any more, since the person signing up is told.
- **Sessions don't expire, unless asked to.** Signing in has a "Keep me signed in" box, ticked at first. Ticked, and after signing up, people stay signed in on a device until they sign out, delete the app or reset their password. Tokens are still swapped on every use, and a stolen one still ends its session. Unticked, the session ends after a day without use, or when the browser closes.

**How sessions last.** Each session remembers whether the box was ticked. Ticked, its newest token has no end date, and its cookie lasts 400 days, the most that browsers allow, starting again on every visit. Unticked, each token lasts a day and its cookie has no end date, so the browser drops it on closing. Used tokens are kept for 30 days to notice stolen ones. On phones the token sits in the Keychain or Keystore, through `expo-secure-store`, and stays out of backups.

**Resetting a password (US-30)** works the same way: an emailed code, from the same hourly limit and with the same 5 attempts, entered together with the new password. It ends every session and starts a new one on that device. An email without an account, or never confirmed, leads to signing up, which sets a password anyway.

## Consequences

- On a phone, closing the app doesn't end an unticked session, because phones close apps by themselves. It ends after the day.
- iPhones keep the Keychain when an app is deleted, so installing CineZone again would find the old session. This has to be solved before there is an installable iPhone app.
- A browser set to reopen its tabs may bring the cookie back after closing. The day without use still applies.

- Anyone can find out whether an email has a CineZone account. That makes password guessing easier to aim, so the sign-in limits (EN-04) matter more.
- A stranger can use up an email's codes, and make its owner wait up to an hour to sign up or reset a password.
- A stolen phone stays signed in until its owner resets their password.
- Nobody can confirm an address without reading its inbox.
