# ADR-0033: Error reports go to PostHog Cloud EU

- **Status**: Proposed
- **Date**: 2026-12-24

## Context

A failing API is noticed only when a coach says so. The function log keeps one line per server error
for one hour on the Vercel Hobby plan, and nothing sends an alert. Client and coach data, health data
included, must not leave GymOS.

## Decision

1. The API sends server errors to PostHog Cloud EU, on the free plan. The web app follows in a later
   change. The owner is told by email, checked hourly.
2. An event is built from a short list of fields. Error messages, addresses, request data, ids of
   clients and coaches, IP addresses and query text are never sent. One shared function
   (`cleanException` in `@gymos/core`) does this, and tests check the bytes that leave. The request
   id is sent only when it is a UUID; codes and database names only when they are one short word.
3. One reporting function calls a list of targets: the log line first, then PostHog. Another target is
   one more entry.
4. The API sends after it has answered (`waitUntil` from `@vercel/functions`), with a time limit and
   one retry. A failure of PostHog never changes or delays an answer.
5. Without `POSTHOG_PROJECT_TOKEN`, nothing is sent. This is not a start error.
6. Every failure also writes one structured log line with the request id.
7. Each running instance sends at most 10 reports of one error kind at once, then one every
   10 seconds. These are the numbers of PostHog's
   [burst protection](https://posthog.com/docs/error-tracking/cutting-costs), which its library
   applies to automatic capture only. It bounds a burst, not a month, so a billing limit is also set
   in PostHog.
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

Alternatives: Sentry (an email for each new error, but a second tool once events come); logs only (no
alert); Vercel Pro with a log drain (a monthly price, and only safe with clean logs).
