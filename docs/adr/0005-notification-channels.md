# 0005: Notifications go through channels

**Status:** accepted, January 1, 2027

## Context

CineZone starts with email and adds in-app messages later. SMS or WhatsApp may follow, and the email provider will change once real email is sent.

## Decision

- The `Dispatcher` knows only the `NotificationChannel` interface. It records one delivery per event and channel, so a repeat or retry only uses the channels that haven't succeeded.
- `EmailChannel` renders the message and hands it to an `EmailSender`. `SmtpEmailSender` is the only one today, and sends to Mailpit.
- Deliveries are saved outside the event's transaction. If that is rolled back after an email went out, the record stays.
- Delivery records hold the user's ID and the kind of message, never the address or the link.

## Consequences

- A new channel is one class and one entry in `consumer.ts`. A new provider is one class.
- If the service stops between sending an email and recording it, that email is sent twice. Mail servers offer no way to rule this out.
