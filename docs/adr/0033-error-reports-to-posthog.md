# ADR-0033: Error reports go to PostHog Cloud EU

- **Status**: Accepted (owner, 2026-12-24, O686)
- **Date**: 2026-12-24

## Context

Server errors should reach the owner by email. Client and coach data, health data included, must not
leave GymOS.

## Decision

1. When a token is set, the API sends unhandled request errors, failed nightly jobs and failed
   starts to PostHog Cloud EU, on the free plan. An hourly alert in PostHog, set up by hand, emails
   the owner. The web app follows in a later change. This covers errors our code catches and does
   not replace uptime checks.
2. A report holds the error's type, the places in the code with the source lines around them, and a
   short list of fields. The source lines are lines of our public code and of packages, sent as
   written. Error messages, web addresses, request data and the text of the queries run are never
   sent, and the code puts no id of a client or coach into a report. The API removes messages first,
   and one shared function (`cleanException` in `@gymos/core`) then keeps only listed fields; tests
   check the bytes that leave. A request id is sent only when the API made it. Codes, database names
   and error names come from the code and the database, not from personal data; the check limits
   their shape, not their meaning. The API sends no coach's or client's IP address. A web report
   goes from the browser, so PostHog's server receives the coach's IP address with it; "Discard
   client IP data" must be on and the GeoIP step off before the web token is set, so the address is
   not stored with the report
   ([PostHog](https://posthog.com/docs/privacy/data-collection#ip-data-capture)).
3. One reporting function calls a list of targets: the log line first, then PostHog. Another target is
   one more entry.
4. The API sends in the background (`waitUntil` from `@vercel/functions`), with a three-second
   limit for each try and one retry. If PostHog asks for a wait before the retry, one send can take
   about 36 seconds. The answer never waits for PostHog, and a failure of PostHog never changes it.
5. Without `POSTHOG_PROJECT_TOKEN`, nothing is sent. This is not a start error.
6. Every reported error also writes one structured log line, with the request id when there is one.
7. Reports are limited per kind of error in each instance. Before the token is set, a billing limit
   is set in PostHog if the plan allows it.
8. With a token, a failed start is reported on Vercel and on the VM. The VM waits a few seconds for
   the send, then exits.

For the web app, when it is built: the browser stores nothing for PostHog; no recording, autocapture,
page views, profiles, remote settings or remote code; it talks to PostHog directly, with no proxy path,
which would forward session cookies. Session recording needs a new ADR.

## Consequences

- The owner is emailed about reported errors. One tool for errors now and product events later.
- No messages in the tool: type, code, place and, when there is one, the request id have to be
  enough.
- Affected coaches cannot be counted.
- Two server packages: `posthog-node` and `@vercel/functions`.
- A report is lost if PostHog is slow or down; the log line stays.
- Revisit if the free plan's limits are reached, or if the places in the code prove too thin without
  messages.

Alternatives: Sentry (an email for each new error, but a second tool once events come); logs only;
Vercel Pro with a log drain (a monthly price, and only safe with clean logs).
