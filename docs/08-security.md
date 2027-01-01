## Security

CineZone follows least-information disclosure and defense in depth: every layer assumes the one in front of it can fail, and no response tells a caller more than they need. Hiding things is an extra layer on top of real controls, never a replacement for them.

### Threat model

| Threat | Example | Main controls |
| --- | --- | --- |
| Account takeover | Credential stuffing on sign-in | argon2id hashes, rate limits and lockout, short access tokens, refresh rotation with reuse detection |
| Route discovery | Probing /admin to learn what exists | 404 for anything the caller can’t see. Whether an email has an account isn’t hidden ([ADR 0010](adr/0010-codes-and-honest-answers.md)) |
| Reading other people’s data | Changing a hold or ticket ID in a request | Every query scoped to the caller; random UUIDs, not counting numbers; ownership tests on every endpoint |
| Injection | {“$ne”: null} in a sign-in body; a script hidden in an imported cinema name | Strict zod schemas that refuse $ and dotted keys, Mongoose filter sanitising, imported text treated as untrusted and escaped on output |
| Seat hoarding by bots | Holding many seats to block sales | One active hold per user, 6-seat cap, per-user and per-IP limits on holds |
| Payment forgery | A fake “payment succeeded” webhook | HMAC signature check, amount checked against the order, idempotency |
| Ticket forgery or reuse | A screenshot of someone’s QR | Signed QR codes, single-use check-in, screen and time window |
| Leaked secrets | A key committed to git or written to logs | GitHub secrets, push protection and gitleaks, log redaction |
| Vulnerable dependencies | A known flaw in a package or base image | Dependabot, npm audit and Trivy in CI, pinned base images |
| One service compromised | An attacker inside the catalog container | Each service has its own MongoDB user limited to its own database, Redis users per service, only HTTPS port 443 open on the VM |

### Controls

- **Responses:** 404 for anything the caller isn’t allowed to see, identical to a real 404; 401 only for a missing or expired token. Sign-in and sign-up say plainly whether an email has an account, because helping people matters more here than hiding it ([ADR 0010](adr/0010-codes-and-honest-answers.md)).
- **Passwords:** argon2id, which salts every hash; at least 10 characters; common and repetitive passwords refused in the app, using a bundled list ([ADR 0007](adr/0007-password-rules-in-the-app.md)).
- **Tokens:** access tokens last 15 minutes and are signed with a private key; refresh tokens are random, stored hashed, rotated on every use, and reuse revokes the whole session. The app keeps them in secure storage on phones and in httpOnly cookies on web. Signing out revokes that session.
- **Emailed codes:** confirmation codes have 6 digits, are stored as argon2id hashes, last 10 minutes, work once and allow 5 attempts. An email gets at most 5 an hour. Reset tokens are random, hashed, short-lived and single-use. Neither is ever logged or copied to the Messages screen. Sessions last until someone signs out, or for a day without use, or until the browser is closed, if they chose not to stay signed in, and a password reset revokes every session.
- **Personal details:** only the full name is asked for; phone number, address and date of birth are optional. They stay in Identity, are only shown to their owner, and never go into events or logs.
- **Input:** strict zod schemas on every body, query and path parameter; request size limits; no raw query building. There’s no SQL in this project; anywhere SQL appears, queries are parameterised.
- **Form fields:** every field people fill in, admin screens included, checks that its value is the right type and a real one of its kind:
  - The field refuses characters that can never belong, such as letters in a phone number, and opens the matching keyboard on phones.
  - Leaving a field with a wrong value shows a short message next to it, such as “Please enter a valid phone number”. It goes away as soon as the value is right, and never appears halfway through typing.
  - Choices, such as a country or a date, are picked from valid ones where possible.
  - Nothing is sent while a field is wrong. The service then checks the same format again, because the app can be bypassed. The one exception is easy passwords ([ADR 0007](adr/0007-password-rules-in-the-app.md)).
- **Output:** imported and user-supplied text is escaped; error bodies hold no stack traces, versions or internal host names.
- **Headers and CORS:** helmet on every service, a content security policy for the web build, CORS limited to CineZone’s own origins.
- **Service boundaries:** the gateway strips internal headers sent by clients; each service verifies the token itself and re-checks permission, ownership and cinema scope rather than trusting the gateway; Kafka ACLs per topic are a stretch item.
- **Audit log:** sign-ins, lockouts, token reuse, admin edits, cancellations and imports, written append-only with who, what, when and the request ID. Admins read it as the system log, and only token reuse and a burst of lockouts raise an alert (US-28).
- **Scanning:** CodeQL, dependency review, npm audit, Trivy and gitleaks on every PR, plus a nightly OWASP ZAP baseline scan against staging.
- **Out of scope for v1.0.0:** two-factor sign-in for admins, which is the first security item for v1.1.

### Roles and permissions

Three fixed roles map to permissions in one shared package, packages/authz, which the app, the gateway and every service import, so the layers can’t drift apart. Tokens carry the role, and each layer looks up its permissions from the same map; a role change takes effect at the next token refresh, within 15 minutes.

| Role | Permissions | Scope |
| --- | --- | --- |
| Anyone | showtime:read, cinema:read | Public listings only |
| Moviegoer | hold:create, hold:manage, order:create, ticket:read, message:read | Only their own holds, orders, tickets and messages |
| Usher | ticket:scan | Only their own cinema |
| Admin | cinema:edit, movie:edit, showtime:cancel, import:run, review:resolve, audit:read, message:read | All cinemas |

**Checked at every layer:**

1. **App:** hides screens and buttons a role can’t use, from the same map. This is for a clean experience only and is never trusted.
2. **Gateway:** verifies the token, turns away unknown routes and the wrong role with 404, and applies rate limits.
3. **Service:** verifies the token again, checks the permission, then puts ownership or cinema scope into the database query itself, so a missed check finds nothing rather than someone else’s data.
4. **Database:** each service has its own MongoDB user with access to its own database only, collections have schema validation, and Redis has one user per service.

Every route must declare its permission, and a test fails the build if one doesn’t. Denials answer 404, as everywhere else. A role editor screen and per-field permissions are out of scope: in v1.0 admins and ushers are created by the dummy-user script (US-03, EN-06), and no route can grant a role. Admin passwords are never published with the demo.
