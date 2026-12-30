# ADR-0033: Error reports and action counts go to PostHog Cloud US

- **Status**: Accepted (owner, 2026-12-24, O686) for the EU region; the move to the US region is proposed
- **Date**: 2026-12-24
- **Amendment**: the web app counts six actions (decisions 9 to 11), accepted by Khubaib, 2026-12-24 (O717).
- **Amendment**: PostHog Cloud US instead of the EU, proposed 2026-12-30. Khubaib picked the region (O866); this text waits for the owner's acceptance.

## Context

Server errors should reach the owner by email. Client and coach data, health data included, must not
leave GymOS.

## Decision

1. When a token is set, the API sends unhandled request errors, failed nightly jobs and failed
   starts to PostHog Cloud US, on the free plan. An hourly alert in PostHog, set up by hand, emails
   the owner. The web app sends its errors too. This covers errors our code catches and does
   not replace uptime checks. A save that worked but whose answer could not be stored for a safe
   repeat is reported too. (accepted by Khubaib, 2026-12-25)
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
9. The web app counts six actions: opening the new-client form, saving a new client, making a plan,
   publishing a plan, saving a check-in and downloading a plan PDF. A count is sent only when the
   action succeeds. It holds the action's name and the technical fields needed to deliver it (project
   token, a random id that lasts until the page is reloaded, and the settings that stop a person
   profile and location lookup). It holds no name, id, value or address. It uses the same cleaning
   function and the same browser settings as error reports.
10. The Account screen of the web app says that errors are reported and actions are counted, in the
    same release as the data it describes.
11. Grafana with OpenTelemetry is a later step for server health and speed. This record does not
    approve it; it needs its own record before anything is sent there.

For the web app, when it is built: the browser stores nothing for PostHog; no recording, autocapture,
page views, profiles, remote settings or remote code; it talks to PostHog directly, with no proxy path,
which would forward session cookies. Session recording needs a new ADR.

## Consequences

- The owner is emailed about reported errors. One tool for errors now and product events later.
- No messages in the tool: type, code, place and, when there is one, the request id have to be
  enough.
- Affected coaches cannot be counted.
- Reports are stored in the US. PostHog recommends its EU cloud for robust GDPR compliance
  ([PostHog](https://posthog.com/docs/privacy/data-storage)), so look at the region again before a
  tenant in the EU signs. New EU projects discard IP addresses by default; a US project has to be
  set by hand ([PostHog](https://posthog.com/docs/privacy/gdpr-compliance)).
- Two server packages: `posthog-node` and `@vercel/functions`.
- A report is lost if PostHog is slow or down; the log line stays.
- Revisit if the free plan's limits are reached, or if the places in the code prove too thin without
  messages.
- The owner sees which of the six actions are used, not by whom.
- One more sentence on the Account screen.

Alternatives: Sentry (an email for each new error, but a second tool once events come); logs only;
Vercel Pro with a log drain (a monthly price, and only safe with clean logs). For the counts: no
counting (no view of use); autocapture and page views (much more data, from screens that show client
records).
