# ADR-0031: Sign in with Google on the web, Apple with the iPhone app, and "Remember my email"

- **Status**: Accepted (owner, 2026-12-24)
- **Amendment**: one gym per coach account, accepted by the owner 2026-12-24 (O685). One coach account belongs to one gym (O669), so the row "A coach in two gyms" falls away, and with it the gym switcher (ADR-0029 T8b). T8a stays as built.
- **Date**: 2026-12-24
- **Relates to**: [ADR-0002](0002-jwt-refresh-sessions.md) (sessions, kept as they are), [ADR-0006](0006-coach-self-signup-otp.md) (coach sign-up with an email code, kept and extended), [ADR-0029](0029-security-and-tenancy-hardening.md) (cookies only on web, no third-party script, tasks T8a and T8b), [ADR-0030](0030-global-toast-and-session-end.md) (session end). The owner's standing order of 2026-12-24: the web app first, no mobile work.
- **Building is a separate go-ahead.** Nothing here starts before the web app is production ready.

Words used: a **provider** is Google or Apple, the company that vouches for a person. An **identity** is one provider's number for one person (Google calls it `sub`). **Linking** ties an identity to a GymOS account. The **redirect flow** sends the browser to the provider's own page and back with a one-time code that our server exchanges.

## Context

A coach signs in with email and password only. Accounts are created by coach self sign-up with a 6-digit email code (ADR-0006). There is one `users` row per person; `email` is unique across all gyms; `password_hash` may be null (`packages/db/src/schema/tenancy.ts`). Every sign-in ends in the same session code: a rotating refresh token and a 15-minute access token in HttpOnly cookies, 7 days idle and 30 days absolute (ADR-0029).

The owner asked for more sign-in methods, with Google and Apple named, and for a "Remember me" box that remembers only the email.

What the official sources say, read or searched on 2026-12-24:

- **Apple, App Store Review Guideline 4.8** (read; the page says "Last Updated: October 16, 2026"): an app that uses a third-party login "must also offer as an equivalent option another login service" that limits data collection to name and email, lets users keep their email address private, and does not collect interactions for advertising without consent. It binds the iPhone app, not the website. Sign in with Apple meets it. <https://developer.apple.com/app-store/review/guidelines/#login-services>
- **Apple, Guideline 5.1.1(v)** (read, same page): "If your app supports account creation, you must also offer account deletion within the app." The iPhone app has sign-up and no account deletion.
- **Apple, Sign in with Apple** (read): the name is sent only the first time; on duplicates, "let the user know that they're creating a new account, and ask if they have any existing accounts to link to." <https://developer.apple.com/documentation/signinwithapple/authenticating-users-with-sign-in-with-apple>
- **Google** (search summary; re-read before building): verify the identity token on the server and use `sub` as the identifier, never the email. <https://developers.google.com/identity/gsi/web/guides/verify-google-id-token>
- **Google, brand verification** (search summary): the home page "can not be only a login page", and the privacy policy is "hosted within the same domain as your application's home page". <https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification>
- **OWASP Authentication Cheat Sheet** (search summary): identify a provider's person by issuer and subject, and do not link accounts because an email matches. <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- **NIST SP 800-63B-4** (search summary): email is not to be used for out-of-band authentication; codes that confirm an address or recover an account are not affected. <https://pages.nist.gov/800-63-4/sp800-63b.html>
- **ADR-0029**: the web pages load no third-party script.

## Decision

The owner's answers of 2026-12-24 are marked (1) to (8); their rows are in `docs/revamp/rulings.md`.

### 1. Methods

- **Google on the web** is the first new method (1). **Apple comes together with the iPhone app** (1), because Guideline 4.8 applies once the iPhone app shows a Google button. The table and routes below take any provider, so Apple is an addition, not a rework.
- **Not now:** passkeys, an emailed code or link as a way to sign in, and a second step with an authenticator app. Passkeys and a second step are under "Revisit when". An emailed code as a sign-in method is rejected (NIST).
- Email and password stay, unchanged.

### 2. Protocol and library

- OpenID Connect in the redirect flow: authorization code with PKCE, plus `state` and `nonce`. No provider script is loaded on our pages, so ADR-0029's content security policy holds.
- Library: [`openid-client`](https://github.com/panva/openid-client) 6, certified by the OpenID Foundation and written by the author of `jose`, which the API already uses. It is one new dependency of `apps/api`, and this ADR is its reason. The flow is not written by hand.
- The request always carries `prompt=select_account`, so on a shared computer the last person's Google account is never used silently.
- Scopes: `openid email profile` only. No Google access or refresh token is stored: the identity is needed once, at sign-in.
- The provider's settings (client id, client secret) come from the environment and are set by piped commands only. While they are unset the routes answer 404, as the cron route does.

### 3. Data

One new table, `user_identities`:

| Column                       | Note                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `id`                         | UUID                                                                                              |
| `user_id`                    | the GymOS user                                                                                    |
| `provider`                   | `google` now, `apple` later                                                                       |
| `issuer`, `subject`          | from the identity token                                                                           |
| `email_at_link`              | the provider's email when the link was made, for support and audit; never used to find an account |
| `created_at`, `last_used_at` | timestamps                                                                                        |

Unique keys: `(issuer, subject)`, so one identity belongs to one user, and `(user_id, provider)`, so a GymOS user has one Google account. `users` does not change. Each link, unlink and provider sign-in writes an audit row.

### 4. The cases

| Case                                                          | What happens                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The identity is already linked                                | Sign in. The same session, limits and cookies as a password sign-in.                                                                                                                                                                                                                                                       |
| No link, and the provider's verified email matches an account | **Proof once, then link** (2). A panel "Is this you?" asks for the account's password, or sends a 6-digit email code when the account has none. Wrong answers count against the same per-account back-off as sign-in. Nothing is linked by an email match alone.                                                           |
| No link, and no account with that email                       | **Sign-up with name and email filled in** (3). Phone and gym name or join code are still asked, as today. No password and no email code are needed, because the provider has proven the address. The user, memberships, coach row and identity are created in one transaction, with `email_verified_at` set.               |
| The provider says the email is not verified                   | The provider's email is not trusted. The person goes through normal sign-up with the emailed code, and the identity is linked only after that.                                                                                                                                                                             |
| The provider's email differs from the GymOS email             | This looks like a new person. If the phone number then turns out to be taken, the message says: sign in with your email and password, then connect Google in Account. Linking from Account needs no email match.                                                                                                           |
| Apple's hidden email (later, with the iPhone app)             | The relay address becomes the account's email only when the person creates a new account with it; our mail domain is then registered with Apple so codes and resets arrive. An existing coach links Apple from Account, or through the proof panel after typing their GymOS email, because a hidden address never matches. |
| A coach in two gyms                                           | Nothing changes: one account, one sign-in. Which gym opens is decided by ADR-0029 T8a (the token's gym) and T8b (a switcher). T8a is on `main` before this is built.                                                                                                                                                       |
| A coach who was removed                                       | A provider sign-in gives no more access than a password sign-in. An account with no live membership is signed out (issue 698 is fixed first). A soft-deleted user is refused.                                                                                                                                              |
| Disconnecting                                                 | "Disconnect Google" in Account works **only when the account has a password** (5). A Google-only coach sets a password in Account, after a fresh Google sign-in as proof, or through "Forgot password", which now also works for an account without a password (the emailed code proves the address).                      |
| Signing out everywhere                                        | Unchanged: every GymOS session of the user ends, however it was started. It does not sign the person out of Google; `prompt=select_account` covers the shared computer. A password reset still ends every session.                                                                                                         |
| The Google account's email changes later                      | Nothing breaks: the link is by `subject`. The GymOS email stays as it is.                                                                                                                                                                                                                                                  |
| The button is pressed twice, or in two tabs                   | The pending step lives in one HttpOnly cookie that lasts 10 minutes and is tied to `state`. A second return with a used `state` is refused.                                                                                                                                                                                |

### 5. "Remember my email"

The owner's decision: build it, **unticked by default**, kept in this device's local storage (4), with the words **"Remember my email"** and the forget link **"Not you?"** (6).

- A real checkbox between the password field and "Sign in". The forget link shows only while an email is remembered; its accessible name is "Not you? Forget this email".
- Saved only after a successful email-and-password sign-in with the box ticked. The value is the email and nothing else, under the key `gymos.rememberedEmail`, through `packages/platform/src/storage.ts`.
- On the next visit the email field is filled and the box is ticked. Signing in with the box unticked, or pressing "Not you?", removes the value at once and empties the field.
- Never the password, never a token. The session is not made longer. Sign-out keeps the remembered email, which is its purpose; it is one device's choice, and "sign out everywhere" does not reach it.
- The browser's password manager is not disturbed: the fields keep `autocomplete="username"` and `current-password` ([web.dev sign-in form guidance](https://web.dev/articles/sign-in-form-best-practices)), and the remembered value is written only into an empty field.
- It applies to the email-and-password way only. Google shows its own account chooser.
- Unticked by default because gym computers are often shared.
- The iPhone app is not part of this decision.

### 6. What the owner provides

The live site has no domain of its own yet (7). Google's brand verification needs a domain the owner controls, a home page that is not only a sign-in page, and a privacy policy on the same domain that names the Google data used (name and email). Before the Google button goes live:

1. A domain, pointed at the web app.
2. A public home page and a privacy policy on that domain.
3. A Google Cloud project with the consent screen set up and brand verification passed.
4. The client id and secret, set by piped commands.

For Apple, later: the Apple Developer Program membership the iPhone app needs anyway, a Services ID, a key, and the mail domain registered with Apple's private email relay.

### 7. The look

A Google button and a checkbox change the approved sign-in screen. The designer session draws a moving prototype at 390 and 1440 with the existing Glass Deck parts (8), after reading [Google's branding guidelines](https://developers.google.com/identity/branding-guidelines): the button carries Google's mark and one of Google's approved sentences. Nothing is built before the owner approves the prototype, and the new words go into [`docs/revamp/design/auth/design.md`](../revamp/design/auth/design.md).

## Tasks

Nothing starts until the web app is production ready and the owner gives the go-ahead to build. Each task is one small PR off `main` that ships on its own, with the test that would have failed before it, a fresh review, green CI and the owner's word to merge. No mobile work is in these tables. Sizes: S under a day, M one to two days.

### Before any code

| Id     | What                                                                                                                                                                                                                                                      | Who                                | Blocks          |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------- |
| **P1** | Moving prototype of the sign-in and sign-up screens with the Google button, the "Is this you?" panel, the checkbox and "Not you?", at 390 and 1440, light and dark, short screens included. The owner approves it; the words go into the auth design doc. | designer session                   | R1, G3, G4, G5  |
| **P2** | A domain for the live site, pointed at the web app.                                                                                                                                                                                                       | the owner                          | P3, P4          |
| **P3** | A public home page and a privacy policy on that domain. Words approved by the owner. One small web PR.                                                                                                                                                    | the owner's words; an agent builds | P4              |
| **P4** | Google Cloud project, consent screen, brand verification, a web client with the return address. Client id and secret set with piped commands, never in the repo.                                                                                          | the owner                          | the button live |

### On `main` first (other work, not these tasks)

| What                                                   | Why                                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------------------- |
| ADR-0029 task T8a                                      | the principal follows the token's gym before a second way to sign in exists |
| Issue 698                                              | an account with no live membership is signed out, whichever way it signs in |
| PRs 636 and 653 (change password)                      | the Account task builds on them                                             |
| PR 687 and the repeated-save work (issues 622 and 637) | the new routes use the same shared client                                   |

### "Remember my email" (ships before Google if wanted)

| Id     | Goal                                                                                                                                                                                                                                                                                  | Main files                                                                                                                           | Depends on | Test that proves it                                                                                                                                                                                                                                                                                                 | Model  | Size |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---- |
| **R1** | The checkbox "Remember my email" (unticked by default) and "Not you?" on the sign-in screen. Stored only after a successful email-and-password sign-in with the box ticked; written into an empty field on the next visit; removed by "Not you?" or by signing in unticked. Web only. | `packages/app/src/features/auth/` (copy, state, form), `packages/platform/src/storage.ts` (the key), auth tests, one Playwright case | P1         | A sign-in with the box ticked stores the email and nothing else; the next visit shows it with the box ticked; "Not you?" removes it and empties the field; a failed sign-in stores nothing; a sign-in unticked removes an older value; the password never reaches storage; the `autocomplete` values are unchanged. | Sonnet | S    |

### Google on the web

Order: **G1, G2, G3, G4, G5, G6**. The Google button is shown to coaches only when G2 to G5 are all on `main` and P4 is done; until then the routes answer 404 because the client id is unset.

| Id     | Goal                                                                                                                                                                                                                                                                                                                                                                                                                                                | Main files                                                                                                                                                             | Depends on         | Test that proves it                                                                                                                                                                                                                                                                                                                         | Model  | Size |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---- |
| **G1** | The `user_identities` table with its two unique keys. The migration says how row-level security treats the table when ADR-0029 T6a lands.                                                                                                                                                                                                                                                                                                           | `packages/db/src/schema/`, one migration under `packages/db/migrations/` (**owner's word**), a schema test                                                             | None               | Two users cannot hold the same identity; one user cannot hold two Google identities.                                                                                                                                                                                                                                                        | Opus   | S    |
| **G2** | Start and return routes for Google in the redirect flow with `openid-client`: `state`, `nonce` and PKCE in one short-lived HttpOnly cookie; `prompt=select_account`; scopes `openid email profile`; 404 while the client id is unset; a per-address rate limit. A linked identity opens a session exactly as a password sign-in does. Anything else returns to sign-in with a neutral notice for now. The owner runs the install of the dependency. | a new file under `apps/api/src/routes/`, `apps/api/src/env.ts`, `packages/modules/src/identity/` (find by identity), contracts and OpenAPI, tests with a fake provider | G1, T8a, issue 698 | A return with a wrong or reused `state`, a wrong `nonce`, a wrong audience or issuer, or an expired code is refused; a linked identity gets the same cookies and limits as a password sign-in; a soft-deleted user and a user with no live membership are signed out; no provider token is stored; with no client id the routes answer 404. | Opus   | M    |
| **G3** | "Is this you?": a return whose verified email matches an account sets a pending cookie (10 minutes) and shows a panel that asks for the password, or sends a 6-digit email code when the account has none. A right answer links and signs in. Wrong answers use the same per-account back-off as sign-in.                                                                                                                                           | the auth routes, `packages/modules/src/identity/`, `packages/app/src/features/auth/` (the panel), tests                                                                | G2, P1             | An email match alone never links (the failing-first case); the right password links and signs in; five wrong answers back off; an expired pending cookie starts over; an unverified provider email never reaches this panel.                                                                                                                | Opus   | M    |
| **G4** | A new person: a return with a verified email and no account opens sign-up with name and email filled in and locked; phone and gym name or join code are asked; no password and no email code. All rows are created in one transaction with the email marked verified. An unverified provider email falls back to normal sign-up.                                                                                                                    | `packages/modules/src/identity/signup-coach.ts`, the sign-up route, the sign-up screen, tests                                                                          | G3                 | A provider sign-up creates all rows or none; the account has no password and signs in with Google at once; a taken phone gives the message that points to "sign in, then connect Google in Account"; the email cannot be changed in this path; a join code still works.                                                                     | Opus   | M    |
| **G5** | Account: a "Connected accounts" row. Connect Google while signed in (no email match needed). Disconnect only when the account has a password. Set a password for an account without one after a fresh Google sign-in. "Forgot password" also works for an account without a password.                                                                                                                                                               | the Account screen, the auth routes, `packages/modules/src/identity/password-reset.ts`, tests                                                                          | G4, PRs 636, 653   | Disconnect without a password is refused (the failing-first case); connect while signed in links the right user; an identity that belongs to another user is refused; an account without a password gets a reset code and then signs in with the password; "sign out everywhere" ends sessions started through Google.                      | Opus   | M    |
| **G6** | Records and docs: notes on ADR-0002 and ADR-0006, the auth design doc's new words, the OpenAPI file, a runbook entry for renewing the Google client secret and for a failed verification, audit rows for link, unlink and provider sign-in.                                                                                                                                                                                                         | `docs/`, `packages/contracts/openapi/`, the audit module                                                                                                               | G5                 | The audit rows exist for each event and hold no token; the docs agree with the code.                                                                                                                                                                                                                                                        | Sonnet | S    |

> **Note, 2026-12-24.** Step G4 says the name and email are filled in and locked. The owner later approved the name as editable ("Approve, name editable (Recommended)", O624), so only the email is locked.

### Later, with the iPhone app (not planned in detail, not started)

- Google and Apple together on the iPhone (Guideline 4.8), with the providers' native libraries, and token routes that check the app's own client ids.
- Apple on the web at the same time: a Services ID, a key, a client secret that Apple lets live at most six months, Apple's server-to-server notices, the mail domain registered with the private email relay, and its own handling of Apple's return by form post, because `SameSite=Lax` cookies are not sent on a cross-site POST.
- Account deletion inside the app (Guideline 5.1.1(v)), with Apple token revocation.
- "Remember my email" on the phone, if wanted.

## Consequences

- **Easier**: a coach with a Google account signs up without choosing a password or waiting for a code, and signs in with one press. A coach on a personal device sees their email filled in.
- **Harder**: a second way in to maintain and test; a table, the routes and two panels; a secret to keep; the Google consent screen and its verification to keep valid; a domain and two public pages to own.
- **Security**: a GymOS account now also depends on its linked Google account. The proof step stops an email match alone from opening an existing account. No provider token is stored. Accounts without a password exist, so "Forgot password" works without one (changed here).
- **Sign-up answers** `EMAIL_TAKEN` and `PHONE_TAKEN` as ADR-0006 decided; this ADR does not change that.
- **Order**: ADR-0029 T8a, issue 698 and the change-password PRs come first.

## Alternatives considered

- **Google's ready-made button and One Tap**: needs Google's script on our pages, against ADR-0029. Rejected.
- **Google and Apple on the web together**: more setup now for little gain on the web. Not chosen (1).
- **Passkeys now**: the strongest sign-in, the largest work, and an associated domain the owner does not have yet. Not chosen (1).
- **Link automatically when Google says the email is verified**: the smoothest; the account would then depend on an email match. Not chosen (2).
- **Link only from Account**: the safest and the least convenient. Kept as the path for a differing email, not as the only path.
- **Refuse a person with no account**, or **create the account at once and ask the rest later**: a dead end, or half-set-up accounts the code does not have. Not chosen (3).
- **"Remember my email" ticked by default**, or **not built**: worse on shared gym computers, or nothing for coaches who do not save passwords. Not chosen (4).
- **A hosted identity service**: ruled out for now by ADR-0006 and ADR-0029.
- **Writing the flow by hand with `jose`**: no new dependency, but it hand-writes what a certified library provides.

## Revisit when

- The iPhone app's turn comes (Apple, account deletion).
- A customer contract, a regulated region or an audit asks for a second step (ADR-0029 names the same trigger).
- The owner has a domain and wants passkeys: they need the same associated domain.
- Gym-specific sign-in addresses are taken up (ADR-0029): the return address then carries a gym.
