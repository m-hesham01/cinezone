# 0006: Signing up again before confirming starts over

**Status:** replaced by [0010](0010-codes-and-honest-answers.md), January 1, 2027

## Context

Someone who loses their confirmation email will sign up again, and needs a new link. But an account that isn't confirmed may have been made by someone else with the same address and their own password. Confirming must not hand them the account.

## Decision

- Signing up again with an unconfirmed email replaces both the password and the link. Only the newest link works, and it belongs to the newest password.
- Once the email is confirmed, signing up again changes nothing. The owner is told about the attempt.
- A new, an unconfirmed and a confirmed email take the same database steps and get the same answer, so their timing doesn't tell them apart.

## Consequences

- Someone can cancel another person's pending link by signing up with their address, and the owner would then hold a link tied to a stranger's password. They would have to do so between the owner's sign-up and their click. Rate limits (EN-04) make this harder, and a password reset (US-30) takes the account back.
- Nobody can confirm an address without reading its inbox.
