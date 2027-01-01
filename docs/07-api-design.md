## API design conventions

- **Style:** REST over JSON, versioned in the path (/api/v1), plural nouns, camelCase fields, ISO 8601 times in UTC.
- **Contract first:** each service defines its requests with zod and generates OpenAPI 3.1 from them; the gateway serves one combined Swagger UI at /docs. CI fails if the generated spec changes without being committed.
- **Errors:** RFC 9457 problem details (type, title, status, detail, instance) with a stable error code, for example SEAT\_UNAVAILABLE. Server errors carry only a generic message and the request ID. Anything a caller isn’t allowed to see answers 404, never 403.
- **Pagination:** cursor based (limit, cursor, nextCursor), never offset, so lists stay stable while showtimes are added.
- **Safe retries:** POST /holds and POST /orders require an Idempotency-Key header; a repeat returns the first response.
- **Auth:** Bearer access tokens (JWT, 15 minutes), rotating refresh tokens stored hashed, which last until someone signs out, or for a day without use if they chose not to stay signed in. The gateway checks the signature; services check roles and ownership.
- **Tracing:** an X-Request-Id on every request, passed into Kafka headers as the correlationId.
- **Limits:** RateLimit headers on every response, 429 with Retry-After when exceeded.

**Main endpoints:**

| Method and path | Service | Who |
| --- | --- | --- |
| POST /auth/register, POST /auth/confirm-email, POST /auth/login, POST /auth/refresh | Identity | Anyone |
| POST /auth/logout | Identity | Holder of the session’s refresh token |
| POST /auth/password-reset, POST /auth/password-reset/confirm | Identity | Anyone; the second needs the emailed token |
| GET /me/profile, PATCH /me/profile | Identity | Anyone signed in, their own only |
| POST /me/password, POST /me/email | Identity | Anyone signed in, with their current password |
| GET /movies/now-showing | Catalog | Anyone |
| GET /movies/{movieId}/showtimes?cinemaId=&format=&date= | Catalog | Anyone |
| GET /cinemas?near=lat,lng&city=&q= | Catalog | Anyone |
| GET /cinemas/{cinemaId}, GET /cinemas/{cinemaId}/showtimes?date= | Catalog | Anyone |
| PATCH /admin/cinemas/{cinemaId} | Catalog | Admin |
| POST /admin/movies, PATCH /admin/movies/{movieId} | Catalog | Admin |
| POST /admin/showtimes/{showtimeId}/cancel | Catalog | Admin |
| POST /admin/imports, GET /admin/imports/latest | Ingestion | Admin |
| GET /admin/review-items?status=, POST /admin/review-items/{itemId}/resolve | Catalog | Admin |
| GET /admin/system-log?kind=&from=&to= | Notification | Admin, read only |
| GET /showtimes/{showtimeId}/seats | Booking | Anyone; marks the caller’s own held seats |
| POST /holds, PATCH /holds/{holdId}, DELETE /holds/{holdId} | Booking | Moviegoer |
| GET /me/bookings/active | Booking | Moviegoer |
| POST /orders | Booking | Moviegoer who owns the hold |
| POST /payments/webhooks/{provider} | Booking | Payment provider, signature checked |
| GET /me/tickets | Booking | Moviegoer |
| GET /me/messages | Notification | Moviegoer; admins get their import messages and alerts here too |
| POST /checkins | Booking | Usher of that cinema |
