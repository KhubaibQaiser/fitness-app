# ADR-0033: Error reports go to PostHog Cloud EU

- **Status**: Proposed
- **Date**: 2026-12-24

## Context

Server errors should reach the owner by email. Client and coach data, health data included, must not
leave GymOS.

## Decision

1. The API sends server errors to PostHog Cloud EU, on the free plan. The web app follows in a later
   change. The owner is told by email, checked hourly.
2. An event is built from a short list of fields. Error messages, web addresses, request data and
   query text are never sent, and the code puts no id of a client or coach into a report. One shared
   function (`cleanException` in `@gymos/core`) does this, and tests check the bytes that leave. A
   request id is sent only when the API made it. Codes, database names and error names come from the
   code and the database, not from personal data; the check limits their shape, not their meaning.
   The API sends no coach's or client's IP address. A web report goes from the browser, so PostHog's
   server receives the coach's IP address with it; "Discard client IP data" must be on and the GeoIP
   step off before the web token is set, so the address is not stored with the report
   ([PostHog](https://posthog.com/docs/privacy/data-collection#ip-data-capture)).
3. One reporting function calls a list of targets: the log line first, then PostHog. Another target is
   one more entry.
4. The API sends after it has answered (`waitUntil` from `@vercel/functions`), with a time limit and
   one retry. A failure of PostHog never changes or delays an answer.
5. Without `POSTHOG_PROJECT_TOKEN`, nothing is sent. This is not a start error.
6. Every failure also writes one structured log line with the request id.
7. Reports are limited per instance, and a billing limit is also set in PostHog.
8. A failed start is reported on Vercel and on the VM. The VM waits for the send before it exits.

For the web app, when it is built: the browser stores nothing for PostHog; no recording, autocapture,
page views, profiles, remote settings or remote code; it talks to PostHog directly, with no proxy path,
which would forward session cookies. Session recording needs a new ADR.

## Consequences

- The owner hears of failures. One tool for errors now and product events later.
- No messages in the tool: the type, the place and the request id have to be enough.
- Affected coaches cannot be counted.
- Two server packages: `posthog-node` and `@vercel/functions`.
- A report is lost if PostHog is slow or down; the log line stays.
- Revisit if the free plan's limits are reached, or if the places in the code prove too thin without
  messages.

Alternatives: Sentry (an email for each new error, but a second tool once events come); the function
log alone (no email); Vercel Pro with a log drain (a monthly price, and only safe with clean logs).
