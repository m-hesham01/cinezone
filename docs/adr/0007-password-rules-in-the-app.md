# 0007: The app refuses easy passwords, not the server

**Status:** accepted, January 1, 2027

## Context

The security plan refuses common passwords using a bundled list. People should learn what their password needs while they type it, never from an answer they waited for.

## Decision

- The app checks each key: at least 10 characters, and not too easy to guess, which means not on the list and not mostly repeating itself. A bar shows weak, fair, good or strong. Nothing else is required.
- The list is the 10 characters and longer part of the 100,000 most used passwords published by the UK's NCSC, taken from SecLists.
- Identity still checks the length, from 10 to 128 characters. It doesn't check the list.

## Consequences

- Feedback is instant, and a password is never sent anywhere to be judged.
- Someone who calls the API without the app can choose a common password. That only weakens their own account.
- Every screen that sets a password, such as the reset in US-30, has to use the same checks.
