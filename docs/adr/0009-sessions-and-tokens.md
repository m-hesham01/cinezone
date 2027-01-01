# 0009: How people stay signed in

**Status:** accepted, January 1, 2027. [0010](0010-codes-and-honest-answers.md) changes how long sessions last and what sign-in says.

## Context

The plan asks for 15-minute access tokens signed with a private key, and refresh tokens that are stored hashed, swapped on every use and kept in a cookie on the web. It doesn't say how the two kinds of client get them, or where the key comes from.

## Decision

- Access tokens are JWTs signed with Ed25519, made with `jose`. They hold only the user's ID and role.
- Every refresh token is its own document, with the session it belongs to. MongoDB deletes it once it expires.
- The app says where it wants the refresh token. Browsers get it only in a cookie that scripts can't read and that is never sent from other sites. Phones get it in the answer, for their secure storage.
- Swapping a token marks it as used and saves the next one in a single transaction. A used token that comes back means someone has a copy. Nobody can tell which of the two is the owner, so the whole session ends and the event goes to the audit log.
- An email that isn't confirmed gets the same answer as a wrong password. Otherwise, signing up with someone's email and then signing in would show whether they already had an account.
- On a server the key comes from `ACCESS_TOKEN_KEY`, which `infra/server/setup.sh` makes there. Without one, Identity makes a temporary key, so nobody needs a secret to run CineZone locally.

## Consequences

- An access token can't be taken back. It works until it expires, at most 15 minutes after signing out.
- If the app uses one token twice by itself, such as from two browser tabs at once, its owner is signed out. The app must refresh one at a time.
- If an answer with new tokens gets lost on the way, its owner has to sign in again. That is the price of catching stolen tokens.
- Replacing the key ends every access token at once. The app then gets new ones with its refresh tokens, so nobody has to sign in again.
- The sign-in screen has to remind people to confirm their email, because the answer can't.
