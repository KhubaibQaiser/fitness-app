# Auth (S01): Glass Deck design

**The prototype wins.** [`prototype.html`](prototype.html) in this folder is the approved design. Where this text and the file disagree, the file wins.
**The proto controls are not the design.** The dashed "proto" pill and its panel (theme, replay entrance, the state list, slow motion, reduced motion, reset, time of day, the line about the three failing values) only exist to judge the prototype. Build none of it. The Today still that the hand-off lands on is a stand-in too (section 7.9): Today's own design is [`../today/design.md`](../today/design.md).

**The Google parts have their own file.** [`google/prototype.html`](google/prototype.html) is the approved design for the Google button, "Is this you?", the new person from Google, "Remember my email" and "Not you?" (O624, section 12), a byte-for-byte copy. It is this folder's prototype with those parts added. For those parts it wins over this text. Its proto panel, the choice of what Google answers, and the place and corner switches are not the design. The mark on its Google button is a stand-in (5.9).

- **State:** approved 2026-12-05. His words are in section 12.
- **Shared parts:** colour, sky, glass, type, spacing, radii, icons, buttons and press, skeletons, motion, breakpoints and accessibility are in [`../shared/design.md`](../shared/design.md). The form parts auth introduced are there too and are not repeated here: the form panel and its resize rule (shared 9.10), the field well with its label inside, focus, helper and error lines and the required asterisk (9.11), password reveal (9.12), the code cells (9.13), the primary while it waits and on success (9.14), the shake (9.15), and their motion (10.8). This file names them and adds only what is auth's.
- **How values were found:** read from the file's CSS and JavaScript. "Measured" means read from the file's layout in headless Chromium (Playwright) at the stated size, fonts loaded, no safe areas, light theme, after each state had settled. Anything the file does not give says "not specified in the prototype" and is listed under [Open points](#16-open-points).
- **Superseded:** the old S01 spec's look (Floodlight, the split layout with the photograph), where it conflicts with this file (rulings O182, O184). The spec's routes and owned paths stay the record ([`../../screens/s01-auth.md`](../../screens/s01-auth.md)).

## 1. Purpose

How a coach gets in: sign in, create a coach account (details, then a code sent by email), and reset a forgotten password (email, then the code and a new password). On success the coach lands on Today without a break: the glass panel that held the form becomes Today's first card.

The idea in one line, from the designer: the sky is the picture and one sheet of mid glass holds the form. The brand stands on the sky, the wordmark "GymOS" and one sentence in the product's own words that names what the coach is doing. Every field is a recessed well. Sign in, create account, the code step, forgot password and reset are five contents of the same panel, so the glass reads as one object changing.

## 2. The real flow today (code on `main`)

Line references are to `main` at the time of writing. Routes: web `apps/web/app/(public)/login`, `signup`, `forgot-password`, wrapped by `AuthSplitLayout` (`apps/web/app/(public)/layout.tsx:4-7`); native `apps/mobile/app/(auth)/login`, `signup`, `forgot-password`.

### 2.1 Sign in

`packages/app/src/features/login/index.tsx`, `login-failure.ts`.

- Fields: **Email** (placeholder "coach@example.com", `inputMode="email"`, required; `index.tsx:103-113`) and **Password** (placeholder "Your password", secure entry, required; `index.tsx:116-127`).
- Rules: email at least 3 characters after trimming, password at least 8 (`index.tsx:52`). The button is disabled until both hold (`index.tsx:135`).
- Button: "Sign in", "Signing in…" while waiting, "Try again" after no answer; an edit turns "Try again" back (`login-failure.ts:73`, `77-79`).
- Links: "Create coach account" (`/signup`) and "Forgot password?" (`/forgot-password`) (`index.tsx:142-151`). Footer line "Pilot build · Pakistan region" (`index.tsx:154-156`).
- Call: `api.login(email, password)` → `POST /v1/auth/login` (`packages/contracts/src/client.ts:237-247`).
- Failures (`login-failure.ts:23-53`): 401 "Email or password is incorrect." on the password field; 429 "Too many sign-in attempts. Try again in a few minutes." (the comment says it covers the per-IP limit and the per-account back-off of up to 15 minutes); 5xx "GymOS is having trouble. Try again in a minute." plus " Reference: {requestId}"; any other status "Sign-in failed (error {status})."; no answer "Can't reach GymOS. Check your connection." with the retry label; anything else "Sign-in failed unexpectedly. Try again.".
- Success: the session flag is set, `me` is put in the query cache, and the app moves to `/` (`index.tsx:57-61`). On web that is `router.replace('/')` (`packages/app/src/features/shell/use-after-session-change.ts:10-18`); on native the root stack's guard moves to the signed-in group by itself (`use-after-session-change.native.ts:1-9`).

### 2.2 Create account

`packages/app/src/features/signup/index.tsx`, `signup-details-form.tsx`, `signup-otp-step.tsx`. Two steps (`index.tsx:23`).

- **Details** (`signup-details-form.tsx:63-120`): **Full name** (required, `autoComplete="name"`), **Email** (required), **Phone** (required, placeholder "+923001234567 or 03001234567", hint "Used to prevent duplicate accounts"), **Password** (required, placeholder "At least 8 characters", `new-password`), **Gym join code** (optional, placeholder "Optional", hint "Leave blank to create your own coaching workspace").
- Rules: name not empty, email more than 3 characters, phone at least 7, password at least 8 (`signup-details-form.tsx:32-37`); the button is disabled until they hold (`:126`). Button "Continue" / "Sending code…" (`:127`).
- Call: `api.signupCoachStart` → `POST /v1/auth/signup/coach/start` (`client.ts:248-249`; route `apps/api/src/routes/auth.ts:114-143`).
- Failures (`signup/index.tsx:30-48`): `EMAIL_TAKEN` and `PHONE_TAKEN` on their fields; `INVALID_PHONE` "Enter a valid phone number (E.164 or local PK)." and `INVALID_JOIN_CODE` "That join code is invalid." on their fields; 429 "Too many attempts. Wait a few minutes and try again." as a form message.
- **Code** (`signup-otp-step.tsx:30-41`): the code field, "Verify and create account" / "Creating account…", "Resend code" / "Resending…". The heading line reads "Enter the code sent to {email}" (`signup/index.tsx:133-135`).
- Calls: `POST /v1/auth/signup/coach/confirm` and `/resend` (`client.ts:250-262`). One combined failure for every API error: "Invalid or expired code. Try again or resend." (`signup/index.tsx:83-90`); 429 "Too many attempts. Wait and try again."; resend failure "Could not resend code. Start signup again." (`:103-108`). Success signs the coach in and moves to `/` (`:76-81`).
- "Already have an account? Sign in" sits under both steps (`:153-157`). There is no way back from the code step to the details.

### 2.3 Forgot password

`packages/app/src/features/forgot-password/index.tsx`, `forgot-request-form.tsx`, `forgot-reset-form.tsx`. Two steps (`index.tsx:19`).

- **Request:** **Email** (required; `forgot-request-form.tsx:26-37`), rule more than 3 characters (`:14`), "Send code" / "Sending…" (`:39`). Heading line "We will email a verification code if the account exists" (`index.tsx:90-92`).
- Call: `POST /v1/auth/password/forgot` (`client.ts:263-264`; route `auth.ts:201-215`), which answers `ok` whether or not the account exists.
- **Reset:** an info line "If an account exists for that email, we sent a verification code." (`index.tsx:36`, `forgot-reset-form.tsx:37-41`), the code field (`:42`) and **New password** (required, `new-password`; `:43-55`). "Update password" / "Updating…" (`:61`). No resend control.
- Calls: `POST /v1/auth/password/reset`, then `api.login` with the new password (`index.tsx:53-54`). One combined failure: "Invalid or expired code. Request a new one." (`:61-65`). Success moves to `/`.
- "Back to sign in" under both steps (`index.tsx:115-119`).

### 2.4 The code field

`packages/app/src/features/auth/otp-code-field.tsx:20-34`: one text input labelled "Verification code", placeholder "6-digit code", digits only and cut to 6 (`:23`), `inputMode="numeric"`, `autoComplete="one-time-code"`, `maxLength={6}` (`:29`), required.

### 2.5 Also in the code

- The web split layout: a photograph column beside the form column (`packages/app/src/features/auth/auth-split-layout.tsx:19-30`, `auth-hero-column.tsx`), with a sliding form panel (`use-auth-panel-slide.ts`).
- A theme toggle in the form column (`auth-form-column.tsx:22`, `auth-theme-toggle.tsx`).
- Tracked-caps eyebrows "COACH", "COACH SIGNUP", "RESET PASSWORD" (`login/index.tsx:95-97`, `signup/index.tsx:129-131`, `forgot-password/index.tsx:86-88`), which the S01 spec already removes.

## 3. Layout

The panel boxes 316 and 504 here are from before the Google button; 5.9 has the new ones.

One scrolling layer over the sky (`position: absolute; inset: 0; z-index: 2`, scrolls up and down, overscroll contained, no scroll bar). In it, the auth column: the brand on the sky and one panel under it (phone), or the two side by side (desktop).

### 3.1 Phone, designed at 390x844

```
column:  width 100%, max-width 520, centred
padding: (safe-top + atop) 16px (safe-bottom + 24px)
atop:    clamp(16px, 14dvh, 140px)      (118.16 at 844 high, 92.96 at 664)
brand:   padding 0 8px
```

Measured at 390x844, sign in, idle:

| Part                   | x   | y     | Width | Height | Notes                                                                                   |
| ---------------------- | --- | ----- | ----- | ------ | --------------------------------------------------------------------------------------- |
| Wordmark "GymOS"       | 24  | 118.2 | 342   | 28     | 16 gutter + 8 brand inset; display 650 24/28, −.02em, `ink-sky`                         |
| Sentence               | 24  | 150.2 | 342   | 24     | 4 below; ui 400 16/24, `ink-sky`; at least 24 tall                                      |
| Panel                  | 16  | 194.2 | 358   | 316    | 20 below the sentence; shared 9.10                                                      |
| Email well             | 28  | 206.2 | 334   | 56     | 12 panel padding; label box at y 214.2                                                  |
| Password well          | 28  | 270.2 | 334   | 56     | 8 below                                                                                 |
| Reveal button          | 314 | 276.2 | 44    | 44     | Shared 9.12                                                                             |
| "Forgot password?" row | 32  | 330.2 | 326   | 44     | Right-aligned; margin `-4px 4px`; the link is 135.9 wide at x 222.1                     |
| Primary "Sign in"      | 28  | 382.2 | 334   | 56     | 4 extra above (shared 9.14)                                                             |
| Footer row             | 28  | 450.2 | 334   | 48     | 4 above; 1 px `rule` on top; "Create coach account" link 185.3 wide at x 172.7, y 452.7 |
| Panel bottom           |     | 510.2 |       |        | 12 padding                                                                              |
| Top veil               | 0   | 0     | 390   | 396    | 3.6                                                                                     |

Other contents at this size (measured, panel heights in section 6): the signup details' five wells start at y 206.2 and are 64 apart from top to top (56 plus the 8 gap), plus 20 more after each field with a helper line (Phone, Gym join code); its primary sits at y 570.2 and its footer row at 638.2. The code step's info line is 52 tall (two lines), its code block 80 tall (label, 24 padding, cells 49 wide and 8 apart at y 290.2).

### 3.2 Phone, short, 390x664

The same rules. `atop` is 92.96, so everything sits 25.2 higher: wordmark y 93, sentence y 125, panel y 169, the top veil 341.2 tall (measured). Sign in idle ends at y 485 and fits with room to spare.

The signup details (504 tall) end at y 673 with the auth column 697 tall, so the page scrolls by 33 px; the primary (y 545 to 601) and the footer row (613 to 661) are in view (measured). In the file the fit rule (section 4) does not run when the panel changes to another form, only when the form already showing changes; ruled (O200): the build runs it on every change, so the arriving sign-up is fitted too (section 4).

### 3.3 Desktop, designed at 1440x1000

The statement and the panel stand side by side on one sky as one centred pair.

```
auth:    min-height 100%; display grid
columns: minmax(0, 372px) 440px      column-gap: 56px
         justify-content: center; align-content: safe center; align-items: center
padding: (safe-top + 32px) 32px 32px
brand:   padding 0
panel:   margin-top 0
```

So the pair (868 wide) is centred in the window, and the statement is centred on the panel: a taller panel (errors, sign-up) grows up and down from the middle and stays in view.

Measured at 1440x1000, sign in, idle:

| Part                   | x   | y   | Width | Height | Notes                                                                                          |
| ---------------------- | --- | --- | ----- | ------ | ---------------------------------------------------------------------------------------------- |
| Wordmark               | 286 | 414 | 372   | 24     | Display 650 20/24, −.02em                                                                      |
| Sentence               | 286 | 454 | 372   | 132    | 16 below; display 650 40/44, −.025em, `text-wrap: balance`, at least 88 tall; three lines here |
| Brand block            | 286 | 414 | 372   | 172    | Its centre (500) is the panel's centre                                                         |
| Panel                  | 714 | 342 | 440   | 316    | `(1000 − 316) / 2 = 342`                                                                       |
| Email well             | 726 | 354 | 416   | 56     |                                                                                                |
| Password well          | 726 | 418 | 416   | 56     | Reveal at x 1094, y 424                                                                        |
| "Forgot password?" row | 730 | 478 | 408   | 44     | Link at x 1002.1                                                                               |
| Primary                | 726 | 530 | 416   | 56     |                                                                                                |
| Footer row             | 726 | 598 | 416   | 48     | Link at x 952.7                                                                                |
| Top veil               | 0   | 0   | 1440  | 320    | The shared vignette at its desktop height                                                      |

Sentence heights at this size (measured): sign in 132 (three lines), create account 132 (three lines), reset 88 (two lines). Code cells are 62.7 wide.

**The round veil behind the brand** (desktop only): a pseudo-element behind the brand block, `inset: -110% -90%` (so 2.8 times the block's width and 3.2 times its height), `border-radius: 50%`, `radial-gradient(closest-side, vig 30%, transparent)`, no pointer events. It is the reference's day-cleared veil, sized so the text sits in its core.

### 3.4 Compact desktop, 1024 to 1279

Columns `minmax(0, 320px) minmax(0, 400px)`, gap 40; sentence 32/36, at least 72 tall. Measured at 1100x760: the pair (760 wide) starts at x 170; panel x 530, 400 wide; sign in idle panel y 222; the sentence 108 tall (three lines) for sign in, 72 (two lines) for create account and reset.

### 3.5 768 to 1023

The phone layout, centred at 520 wide. Ruled (O200): no separate tablet design. Not checked in a browser at these widths.

### 3.6 The sky and the veil

The shared sky (shared 3) unchanged, except the top veil's height on the phone: `calc((safe-top + atop + 64px) / .46)`, so the brand sits in the veil's full-strength part (the first 46% of `linear-gradient(vig 46%, transparent)`). Measured 396 at 844 high, 341.2 at 664. The height transitions over 390 ms `cubic-bezier(.16,1,.3,1)`. At the hand-off it returns to the shared 260 px. Desktop keeps the shared 320 px throughout.

## 4. Fit rules

From the owner's first-round feedback, fixed in the second round: "the form card goes below the viewport when there are multiple errors specially on the signup screen". The file's answer:

**Desktop (from 1024 px):** the pair is centred in the window (`justify-content: center`, `align-content: safe center`) and the statement is centred on the panel (`align-items: center`). When the panel grows, it grows up and down from the middle, the statement stays centred on it, and the shared resize rule carries the top edge (shared 9.10). `safe center` falls back to the start when the pair is taller than the window, so nothing is cut off at the top. Measured at 1440x1000: sign-up with four errors puts the panel at y 200, 600 tall; at 1100x760 at y 80.

**Phone (under 1024 px):** after any change inside the showing form (an error arrives or leaves, a notice arrives, the resend line appears), the script:

```
1. clear the column's inline top padding, so it is back to safe-top + atop
2. top  = that padding
   over = column's scroll height − scroller's visible height
3. if over > 0: top padding = max(24px, top − over)
```

So the brand and the panel move up, never closer than 24 px to the top, until the whole form (and its button) fits; the move is animated because the resize rule carries the panel's top edge. Measured:

| Size    | State                      | Top padding | Panel y | Panel height | Result                                                                                                |
| ------- | -------------------------- | ----------- | ------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| 390x844 | Sign-up, four field errors | 118.16      | 194.2   | 600          | Fits (column 818 tall); nothing moves                                                                 |
| 390x664 | Sign-up, four field errors | 24          | 100     | 600          | Moved to the 24 px floor; primary at y 572 to 628 in view; the footer row (640 to 688) needs a scroll |
| 390x664 | Sign-up, duplicate phone   | 35.96       | 112     | 528          | Moved up by 57 so the column is exactly 664                                                           |

The file's comment says "down to a 16 px top gap"; its code uses 24, and the owner's note says 24. Build 24.

**On a change of content too (ruled, O200).** The fit rule runs on any change of what the panel holds, one form replacing another included, and the panel changes height and position in one layout-spring move that settles once (the resize rule of shared 9.10, carrying the top edge). The file runs it only for changes inside a form (14.2); the build does not copy that.

## 5. Parts

### 5.1 Brand

- Wordmark "GymOS", a paragraph (not a heading): display 650, 24/28 phone, 20/24 desktop, −.02em, `ink-sky`.
- Sentence, the screen's heading (`h1`): phone ui 400 16/24, 4 below the wordmark; desktop display 650 40/44 (32/36 at 1024 to 1279), −.025em, 16 below, balanced wrapping. `ink-sky`.
- The sentence per content, from the file:

| Content                 | Sentence                                |
| ----------------------- | --------------------------------------- |
| Sign in                 | "Sign in to your coaching workstation." |
| Create account, details | "Create your coaching workspace."       |
| Create account, code    | "Create your coaching workspace."       |
| Forgot password         | "Reset your password."                  |
| Reset                   | "Reset your password."                  |
| Reset done              | "Password updated. Signing you in."     |

When it changes the old sentence fades out over 100 ms `linear` and the new one rises 8 px and fades in on the control spring (416 ms), starting at 100 ms. The two sit stacked in one box while they cross: the new sentence is in the flow and sets the box, the old one is laid over it (absolutely placed at its top left). So the box takes the new sentence's height at once when the change starts, with no animation: on desktop sign in (132) to forgot or reset (88) shrinks it by 44, and because the brand is centred on the panel, the brand block re-centres at once (the wordmark moves by half the difference), while the panel's own height animates (7.6).

On native the desktop sentence's balanced wrapping (`text-wrap: balance`), which sets these heights, has no equivalent; the accepted native wrapping, or explicit line breaks per sentence, are not specified in the prototype (shared open point 21).

### 5.2 Panel

The shared form panel (shared 9.10): mid glass, radius 28, padding 12, content gap 8. Phone: the column's width less the 16 px gutters (358 at 390). Desktop: 440 (400 at 1024 to 1279). Labelled by the sentence.

### 5.3 Fields

Each is the shared field well (shared 9.11), with the required asterisk on every required field and nothing on the optional one.

| Form            | Field             | Required | Type and keyboard                                         | `autocomplete`     | Placeholder                    | Helper line                                               |
| --------------- | ----------------- | -------- | --------------------------------------------------------- | ------------------ | ------------------------------ | --------------------------------------------------------- |
| Sign in         | Email             | Yes      | `email`, `inputmode="email"`, no capitals, no spell check | `username`         | "coach@example.com"            |                                                           |
| Sign in         | Password          | Yes      | `password` with reveal, no capitals, no spell check       | `current-password` | "Your password"                |                                                           |
| Create account  | Full name         | Yes      | text, capitalises words                                   | `name`             | "Your name"                    |                                                           |
| Create account  | Email             | Yes      | as sign in                                                | `email`            | "coach@example.com"            |                                                           |
| Create account  | Phone             | Yes      | `tel`, `inputmode="tel"`                                  | `tel`              | "+923000000000 or 03000000000" | "Used to prevent duplicate accounts"                      |
| Create account  | Password          | Yes      | `password` with reveal                                    | `new-password`     | "At least 8 characters"        |                                                           |
| Create account  | Gym join code     | No       | text, capitals, no spell check                            | `off`              | none                           | "Leave blank to create your own coaching workspace"       |
| Code step       | Verification code | Yes      | the shared code cells (shared 9.13)                       | `one-time-code`    | none                           |                                                           |
| Forgot password | Email             | Yes      | as sign in                                                | `username`         | "coach@example.com"            | "We will email a verification code if the account exists" |
| Reset           | Verification code | Yes      | the shared code cells                                     | `one-time-code`    | none                           |                                                           |
| Reset           | New password      | Yes      | `password` with reveal                                    | `new-password`     | "At least 8 characters"        |                                                           |

The phone placeholder is synthetic on purpose (the code's own example looks like a real number).

**Field rules and sentences** (the app's own thresholds; the sentences are new):

| Form           | Field             | Fails when                        | Sentence                                                         |
| -------------- | ----------------- | --------------------------------- | ---------------------------------------------------------------- |
| Sign in        | Email             | under 3 characters after trimming | "Enter your email address."                                      |
| Sign in        | Password          | empty / under 8                   | "Enter your password." / "Passwords have at least 8 characters." |
| Create account | Full name         | empty after trimming              | "Enter your full name."                                          |
| Create account | Email             | under 4 after trimming            | "Enter your email address."                                      |
| Create account | Phone             | under 7 after trimming            | "Enter your phone number, with its country or area code."        |
| Create account | Password          | under 8                           | "Use at least 8 characters."                                     |
| Code step      | Verification code | not 6 digits                      | "Enter all 6 digits of the code."                                |
| Forgot         | Email             | under 4 after trimming            | "Enter your email address."                                      |
| Reset          | Verification code | not 6 digits                      | "Enter all 6 digits of the code."                                |
| Reset          | New password      | under 8                           | "Use at least 8 characters."                                     |

The join code is not checked on the client.

### 5.4 Notice well

A failure that belongs to no field is a quiet well with an icon and a sentence, not a red band. It sits in a slot directly above the primary.

- Well fill and shadow (shared 4), radius 16, padding `12px 16px`, `display: flex`, gap 12, items at the top, 14/20 `ink`.
- Icon 20 px (stroke 1.75) in `over` (the overdue amber), set at the top of the text with no offset (`align-items: flex-start`, no margin: the 20 px icon's top meets the first 20 px line's top), one per kind: `off` (no connection), `warn` (server trouble), `clock` (rate-limited), `lock` (locked out).
- An optional second line (the request reference): 12/16 `ink-2`, 2 above, as a block.
- Measured: one line 44 tall, two 64; two lines plus the reference line 82 (the server notice, phone); three lines 84 (implied by the locked-out panel's 408 in section 6).
- It rises 8 px and fades in on the layout spring (492 ms) as the panel grows (shared 9.10). The alert region announces its sentence. The next submit clears it before the new answer.

### 5.5 Info line

On the code step and the reset step, first in the panel: 14/20 `ink-2`, a 16 px `mail` icon (stroke 2.2, 2 down, in the line's `ink-2`), gap 8, padding `8px 16px 4px`; the address in `ink` 500, breaking anywhere so a long address wraps. Copy: "We sent a 6-digit code to **{email}**." (code step) and "If an account exists for **{email}**, we sent it a 6-digit code." (reset). Measured on the phone: 52 tall (two lines) and 72 (three lines); desktop 32 and 52.

### 5.6 Quiet links and the footer row

- **Quiet link:** a button, `inline-flex`, gap 6, at least 44 tall, padding `0 8px`, radius 12, 14/20 weight 500 `ink-2`, underlined 1 px in `rule`, 4 px below the text (`text-decoration-thickness: 1px; text-underline-offset: 4px; text-decoration-color: rule`). Hover (`(hover: hover)` only): `ink`, over 140 ms `linear` (auth's press rule adds a `color` transition). It presses like every control (scale .96, shared 9.2). Focus ring: the default, 2 px `focus` at −3 px inside its radius 12. Its icon draws in the link's colour (`currentColor`), so it turns `ink` with it.
- On native, where the underline's offset and (on Android) its colour cannot be set, the recipe (for example a 1 px view under the text) is not specified in the prototype (open point 12).
- **Strong link** (the footer's way to the other form): `ink` 650, no underline, a trailing 16 px `right` arrow (stroke 2.2) in `ink`. Its hover rule sets `ink`, which it already is, so it shows no hover change. Press and focus as the quiet link.
- **"Back to sign in":** a quiet link with a leading 16 px `left` arrow, in the link's colour (`ink-2`, `ink` on hover).
- **"Forgot password?" row:** right-aligned, margin `-4px 4px`, under the password.
- **Footer row:** `display: flex`, centred, `space-between`, gap 8, at least 48 tall, 4 above, padding `0 4px 0 16px` (`0 4px` when it starts with a link), a 1 px `rule` on top, 14/20 `ink-2`.

| Content                 | Footer left                                    | Footer right                    |
| ----------------------- | ---------------------------------------------- | ------------------------------- |
| Sign in                 | "New to GymOS?"                                | "Create coach account" (strong) |
| Create account, details | "Already have an account?"                     | "Sign in" (strong)              |
| Create account, code    | "Resend code" and "Edit details" (quiet links) | "Sign in" (strong)              |
| Forgot password         | "Back to sign in" (quiet link)                 | none                            |
| Reset                   | "Resend code" (quiet link)                     | "Back to sign in" (quiet link)  |

**"Edit details" (ruled, O200)** (proposed default, O200; no approved file draws it): a quiet link beside "Resend code" on the code step, returning to the details form with every value still filled in (the content exchange of 7.6, backwards). Open check: whether the server accepts a second sign-up start for the same email was not verified; if it refuses, that is a small API fix (10.4).

**The light and dark switch (ruled, O201).** The owner, on these screens: "need a way to toggle on these screens too". A quiet switch on every auth content, built from the shared language: the segmented control of shared 9.1 on far glass (radius 22, padding 4, buttons 44 tall, 14/20 500 `ink-2`, the active one `ink` 650 on the sliding thumb), two buttons, "Light" and "Dark" (proposed default, O201; no approved file draws it), the pressed one showing the theme in use. Choosing one changes the app's existing theme setting (the Account override of ADR-0019 item 2, as amended by ADR-0022), the same setting the Account screen changes, so the choice carries past sign-in. Placement: absolutely placed so it takes no space in the flow and the fit rules (section 4) are unchanged: on the phone at the top right of the auth column, its centre on the wordmark's line, 16 from the right edge (proposed default, O201; no approved file draws it); on desktop fixed at the window's top right, 32 from the top and the right (proposed default, O201; no approved file draws it). It is named "Theme" (a group with `aria-pressed` buttons). Its exact look (control, words, size, placement, the theme change's motion) is owed to the next auth prototype round (O201); the prototype's own theme button is a proto control, not this.

### 5.7 Buttons

The shared primary (`a-go`, shared 9.2) with the waiting and success looks (shared 9.14), its words per form:

| Form           | Idle                        | Waiting             |
| -------------- | --------------------------- | ------------------- |
| Sign in        | "Sign in"                   | "Signing in…"       |
| Create account | "Continue"                  | "Sending code…"     |
| Code step      | "Verify and create account" | "Creating account…" |
| Forgot         | "Send code"                 | "Sending…"          |
| Reset          | "Update password"           | "Updating…"         |

After "Can't reach GymOS" the sign-in button reads "Try again" until a field is edited.

**Resend code:** the quiet link's words change to "Resending…" while it waits (a second press does nothing); then they return to "Resend code", every error in the form is withdrawn, the cells empty, the code field's line reads "A new code is on its way." (the helper style, 12/16 `ink-2`), the live region says so, and focus goes to the code input. The prototype's wait is 700 ms, a stand-in. While it waits the link keeps its look: no dimming and no `aria-busy`; only its words change, and a second press is ignored (the panel's other buttons stay live). "A new code is on its way." arrives as a cut while the panel resizes (shared 9.10), and stays until an error replaces it under the cells or the form is left; typing in the code does not remove it.

### 5.8 Loading skeleton

The panel's own blocks at their final sizes, so nothing moves when the form arrives (shared 9.8). Measured 316 tall, the same as the sign-in form.

| Block        | Look                                                                                          | Measured at 390x844 |
| ------------ | --------------------------------------------------------------------------------------------- | ------------------- |
| Two wells    | 56 tall, radius 16, well fill and shadow, padding `10px 16px`, each with a 64 by 12 label bar | y 206.2 and 270.2   |
| Link bar     | 112 by 12, right-aligned, margin 12                                                           | x 238, y 346.2      |
| Button block | 56 tall, radius 16, `field` fill, no shadow, 4 above                                          | y 382.2             |
| Footer bar   | 56% wide by 12, margin `22px 16px 18px`                                                       | x 44, y 468.2       |

Bars: radius 8, `field` fill, the shared breath (opacity to .35 and back, 1.3 s). Hidden from assistive technology.

### 5.9 The Google button and the "or" line

**Approved 2026-12-24, not built yet (O624).**

On sign in and on create account, in this order: the primary, the "or" line, the Google button, the footer row (his choice, section 12).

- **The "or" line:** the word "or", 400 12/16 `ink-2`, with a 1 px `rule` line on each side, at least 24 tall, padding `0 16px`.
- **The button:** a custom button inside Google's branding guidelines (https://developers.google.com/identity/branding-guidelines). 56 tall, the width of the primary, radius 16 (his choice; Google's own pill is not used). It is not glass, and its colours are Google's, not Glass Deck tokens:

|       | Fill      | 1 px inside edge | Text      |
| ----- | --------- | ---------------- | --------- |
| Light | `#FFFFFF` | `#747775`        | `#1F1F1F` |
| Dark  | `#131314` | `#8E918F`        | `#E3E3E3` |

- **Inside:** Google's mark at 20 px, a 10 px gap, then "Continue with Google" in Google's button font, 16/24, weight 500. The same words on both screens.
- **Pressed:** the press of every control (shared 9.2). **While the browser goes to Google:** opacity .6, no input. **Focus:** the 2 px ring at 2 px offset.
- **The mark is owed.** The file's mark is a stand-in (Google's earlier four-colour G). Google's page says "It must be the standard color version (the standard color gradient super G logo)", so the build takes the file from Google's download bundle. Google's pages disagree on the font (Google Sans Medium on the guidelines page, Roboto Medium on the button reference); the guidelines page was followed. The text is 16 px on a 56 px button, scaled from Google's 14 px on 40 px (proposed default).
- **Measured:** the sign-in panel is 358 × 412 at 390 (no scrolling at 390x844 or 390x664). The create-account panel is 358 × 600 (it scrolls 60 px at 390x664). At 1440 the panels are 440 wide, 412 and 600 tall.

### 5.10 "Remember my email" and "Not you?"

**Approved 2026-12-24 (O624). Built on the web (ADR-0031, R1); the phone app keeps "Forgot password?" alone.**

- **The checkbox** is the check row (shared 9.53): a 24 px box, radius 8, the check drawn over 240 ms. It starts the row that holds "Forgot password?" (space between, `margin: -4px 4px -4px 8px`). Its words are 400 14/20 `ink`, one step under 9.53's 15/22, so the row fits one line at 390. Unticked at first (ADR-0031, 5).
- **"Not you?"** is the quiet link (5.6) at the end of the email field: 6 from the right, 6 from the top, 44 tall. The field's value stops 96 from the right while it shows. It shows only while an email is remembered, fading over 140 ms. A press empties the email and the password (O645), unticks the box and puts focus in the email field.
- **Another email** (O644): when the remembered email is changed to a different one, the box unticks. Typing the same email back does not tick it again. A tick given after the change stays while that email is corrected. An email emptied by hand is not filled in again.
- **No height is added:** the panel is 412 with and without a remembered email (measured). Until the Google button is built it is 316, also the same with and without.

### 5.11 The locked field

**Approved 2026-12-24, not built yet (O624).**

New with the person who arrives from Google (shared open point 25 has no read-only look). No well. A 1 px `rule` edge, the value in `ink-2`, a 20 px `lock` icon 16 from the right, and the helper line "From your Google account" under it. It takes no input and no focus ring of its own; whether it is in the tab order is not specified (open point 18).

### 5.12 The check that a person is there

Cloudflare Turnstile, approved by Khubaib on 2026-12-25 ("Only when needed", "Rounded").

- Asked on submit at create account and forgot password (and "Resend code" after it). At sign in only when the server asks for it. Its script loads then, not with the page.
- Most coaches see nothing: the primary shows its waiting state while the check runs. The box appears only when Cloudflare needs a tick, directly above the primary: full width by 65, or 150 by 140 centred where there is less than 300 of room. Radius 16, clipped, with 8 more above and below than the panel's gap (16 above, 20 below; Khubaib, 2026-12-25). Its theme follows the app's.
- When it appears the polite region says "Confirm you're a person to go on." The box is a group named "Check that you're a person", before the primary in the tab order. While it shows, the links to another form work, and moving there takes it away. The one exception: a reset sent while the box of "Resend code" shows keeps them off until it is answered. It also goes away once answered; if the keyboard focus was in it, focus goes to the panel.
- It fails when Cloudflare reports an error, when a shown box is not answered, or after 20 seconds with no answer. The notice then shows (10.3) and what was typed stays.

## 6. States

The panel boxes 316 and 504 here are from before the Google button; 5.9 has the new ones.

All 22 states in the prototype's state list, in its order. Panel heights measured at 390x844 and 1440x1000.

| #   | Group          | State                | What it shows                                                                                                                                                                                                           | Panel phone / desktop |
| --- | -------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| 1   | Screen         | Sign in, idle        | Email, Password with reveal, "Forgot password?", "Sign in", the footer row (section 3.1)                                                                                                                                | 316 / 316             |
| 2   | Screen         | Loading the screen   | The skeleton (5.8) in the panel; brand shown                                                                                                                                                                            | 316 / 316             |
| 3   | Sign in        | Field errors         | Submit with both fields empty: "Enter your email address." and "Enter your password." under their wells, both edged; focus on Email; alert "2 problems. Enter your email address. Enter your password."                 | 364 / 364             |
| 4   | Sign in        | Submitting           | The primary waiting (shared 9.14): "Signing in…", the band crossing                                                                                                                                                     | 316 / 316             |
| 5   | Sign in        | Wrong credentials    | "Email or password is incorrect." under the password well, its edge, focus there, one shake (shared 9.15)                                                                                                               | 340 / 340             |
| 6   | Sign in        | Can't reach GymOS    | Notice, `off` icon: "Can't reach GymOS. Check your connection."; the button reads "Try again"                                                                                                                           | 388 / 368             |
| 7   | Sign in        | Server trouble       | Notice, `warn` icon: "GymOS is having trouble. Try again in a minute." with the line "Reference: {request id}" (synthetic in the file)                                                                                  | 406 / 386             |
| 8   | Sign in        | Rate-limited         | Notice, `clock` icon: "Too many sign-in attempts. Try again in a few minutes."                                                                                                                                          | 388 / 388             |
| 9   | Sign in        | Locked out           | Notice, `lock` icon: "Sign-in is paused for this account after too many attempts. Try again in 15 minutes, or reset your password." As built (O200): "Try again in {N} minutes" from the server's remaining wait (10.4) | 408 / 408             |
| 10  | Sign in        | Success, hand-off    | The check draws in the button (shared 9.14); live "Signed in."; 400 ms later the hand-off (7.9). Ends as Today's first card: 358 by 442 at (16, 248) on the phone, 440 by 620 at (560, 160) on desktop (measured)       | ends as the card      |
| 11  | Create account | Details, idle        | Full name, Email, Phone with its helper, Password with reveal, Gym join code (no asterisk) with its helper, "Continue", the footer row                                                                                  | 504 / 504             |
| 12  | Create account | Field errors         | Submit empty: four errors (name, email, phone, password), the phone error on two lines on the phone; the join code untouched; focus on Full name; alert "4 problems. …". Fit rule at 664 (section 4)                    | 600 / 600             |
| 13  | Create account | Duplicate email      | "An account with this email already exists." under Email                                                                                                                                                                | 528 / 528             |
| 14  | Create account | Duplicate phone      | "An account with this phone already exists." under Phone, in place of its helper                                                                                                                                        | 528 / 508             |
| 15  | Create account | Code sent            | Info line "We sent a 6-digit code to coach@example.com.", the code cells, "Verify and create account", footer "Resend code", "Edit details" (O200) and "Sign in"                                                        | 292 / 272             |
| 16  | Create account | Code wrong           | "That code doesn't match. Check it and try again." under the cells, every cell edged, one shake of the row                                                                                                              | 336 / 296             |
| 17  | Create account | Code expired, resend | "That code has expired. Send a new one." under the cells, edged, no shake. "Resend code" as in 5.7                                                                                                                      | 316 / 296             |
| 18  | Forgot         | Email, idle          | Email with its helper (carried over from sign in when typed there), "Send code", footer "Back to sign in"                                                                                                               | 228 / 228             |
| 19  | Forgot         | Code sent            | Info line "If an account exists for coach@example.com, we sent it a 6-digit code.", the cells, New password with reveal, "Update password", footer "Resend code" and "Back to sign in"                                  | 376 / 356             |
| 20  | Forgot         | Code wrong           | As 16, on the reset form                                                                                                                                                                                                | 420 / 380             |
| 21  | Forgot         | Code expired, resend | As 17, on the reset form                                                                                                                                                                                                | 400 / 380             |
| 22  | Forgot         | Reset done           | The check draws in the button; the sentence on the sky becomes "Password updated. Signing you in."; live "Password updated. Signing you in."; 700 ms later the hand-off (the state list's preview waits 1400)           | 376 / 356             |

The file also reaches, by hand, "Account created." (live) when the code step succeeds, then the hand-off after 400 ms.

**Not drawn by the prototype, ruled (O200; words in 10.3):** `INVALID_PHONE` and `INVALID_JOIN_CODE` at sign-up; a 429 at sign-up, code confirm, resend, forgot and reset; too many wrong codes (`OTP_LOCKED`); no pending code (`OTP_NOT_FOUND`); a failed resend; `USER_NOT_FOUND` at reset; a 422 from the API; any other error status. Long emails and names: the info line wraps the address anywhere; the field value ends in an ellipsis; nothing else is specified in the prototype.

**States added with Google (O624; file: [`google/prototype.html`](google/prototype.html)).**

| State                                       | What shows                                                                                                                                                                                                                                                                                                                               | Measured at 390 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| "Is this you?", the account has a password  | Headline "Is this you?". The info line (5.5) with the `user` icon: "A GymOS account already uses **{email}**. Enter its password once to connect Google." The password field, placeholder "Your GymOS password". "Forgot password?". The primary "Connect and sign in". Then "Back to sign in".                                          | 358 × 332       |
| The same, waiting                           | The primary reads "Connecting…"                                                                                                                                                                                                                                                                                                          | same            |
| The same, done                              | Said aloud: "Google connected. Signed in." Then the hand-off (7.9)                                                                                                                                                                                                                                                                       | n/a             |
| The same, wrong password                    | The field shakes (7.4); under it "That password doesn't match this account."                                                                                                                                                                                                                                                             | not measured    |
| "Is this you?", the account has no password | The info line with the `mail` icon: "A GymOS account already uses **{email}**. It has no password, so we sent it a 6-digit code." The six code cells (2.4), the primary, then "Resend code" and "Back to sign in".                                                                                                                       | 358 × 312       |
| More than 10 minutes                        | The notice well (5.4): "That took longer than 10 minutes. Start again with Google."                                                                                                                                                                                                                                                      | not measured    |
| A new person from Google                    | The create-account form with the info line and the `check` icon: "Google confirmed **{email}**. Add your details to finish." The name filled in and open to edit. The email filled in and locked (5.11). Phone, join code, the primary "Create account" ("Creating account…" while it waits), then "Back to sign in". No password field. | 358 × 520       |
| The phone is already used                   | "An account with this phone already exists. Sign in with your email and password, then connect Google in Account."                                                                                                                                                                                                                       | not measured    |
| Google didn't finish                        | "Google sign-in didn't finish. Try again."                                                                                                                                                                                                                                                                                               | not measured    |
| Google has not confirmed the email          | "Google couldn't confirm this email address. Create your account with an emailed code."                                                                                                                                                                                                                                                  | not measured    |

Used again unchanged: "Forgot password?", "Resend code", "Back to sign in", the paused sentence, the wrong-code sentence. Loading, offline and long text for these states are as the form they stand in; none was drawn apart.

## 7. Motion, moment by moment

Values at normal speed. Shared springs, durations and easings: shared section 10; the form parts' motion: shared 10.8.

### 7.1 Entrance

1. The brand rises 8 px and fades in on the layout spring (492 ms), from 0 ms.
2. The panel is dealt like a card, holding its skeleton: from `translateY(46%) scale(.94)` and opacity 0 to rest over 440 ms `cubic-bezier(.3,1.4,.5,1)` (the card spring), also from 0 ms: the brand and the panel start together.
3. When the form is ready, the skeleton fades out over 240 ms `linear` in place while each block of the form fades in over 240 ms `linear`, 20 ms apart. The skeleton's wells are the form's wells, so nothing moves. Timing (ruled, O200, the same rule as Today 4.1): the skeleton shows only if the screen is not ready after 150 ms, then stays at least 400 ms (proposed default, O200; no approved file draws it); the file's 700 ms is a stand-in.
4. On a pointer device (`hover: hover` and `pointer: fine`) focus goes to the first empty field: Email, or Password when the email is remembered (5.10). On touch nothing is focused, so the keyboard does not cover the screen.

React Native: the deal is the card spring's curve, `withTiming` over 440 ms with `Easing.bezier(.3, 1.4, .5, 1)` (the designer's `withSpring({stiffness: 220, damping: 18})` is a different motion; shared 10.1); the skeleton and the form as two stacked views crossfaded with `withTiming(240)`.

### 7.2 Press

Shared 10.3, on every button and link.

### 7.3 Field focus, reveal, code digits

Shared 9.11, 9.12, 9.13 and 10.8.

### 7.4 Submit, and a field error

1. The previous notice is cleared, then every field is checked (5.3).
2. With problems: each failing field shows its error (shared 9.11), the panel resizes (shared 9.10), the phone fit runs (section 4), focus goes to the first failing input, the alert region announces. No call is made.
3. Without problems: the primary waits (shared 9.14) and the live region says the waiting words.

### 7.5 An answer

| Answer                                     | Motion                                                                                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrong credentials, wrong code              | The button returns to its words (roll); the error line arrives under the field; the panel resizes; focus to the field; one shake (shared 9.15)       |
| Expired code, duplicate email or phone     | The same, without the shake                                                                                                                          |
| A notice                                   | The button returns (to "Try again" after no answer); the notice rises 8 px and fades in on the layout spring as the panel grows; the alert announces |
| Next step (details → code, forgot → reset) | The content exchange (7.6)                                                                                                                           |
| Success                                    | 7.8                                                                                                                                                  |

### 7.6 Between sign in, create account, the code step, forgot and reset

The shared content exchange (shared 9.10): old content out over 100 ms `linear` sliding 16 px away, new content in from 100 ms on the layout spring from 16 px, the panel's height on the layout spring throughout. The sentence on the sky changes at the same time (5.1).

**With the Google forms (O624).** The order of the forms, which sets the slide's direction: sign in, "Is this you?", forgot, reset, create account, the new person from Google, the code step. "Is this you?" exchanges with sign in the way forgot does.

- **Direction:** the file orders the contents sign in, forgot, reset, create account, code. Moving to a later one slides the old content left and brings the new one from the right; moving to an earlier one, the reverse.
- **The email follows the coach:** an email typed in the content being left is kept and put into the next content's Email (not into sign-up's), and into the info line's address. So sign in → forgot → reset → back to sign in carries it.
- The arriving content starts fresh: values, errors, notices, reveals and the button's state are reset.
- The page scrolls back to the top (smoothly; at once under reduced motion).
- Focus: on a pointer device, the first empty input of the new content (the code input on a code step); on touch, the panel itself, so the keyboard waits for a tap. The live region says the new sentence.

React Native: one `Animated.View` panel with an animated height from `onLayout` of the incoming form; two keyed children with `exiting` and `entering`.

### 7.7 Edit after an error

Editing a field withdraws that field's error (the panel resizes) and turns "Try again" back into the button's words. Ruled (O200): the file's focus jump is a defect and is not built. Focus stays in the field being typed in; withdrawing an error moves nothing and replays no animation; focus moves to the first error only on submit (14.2).

### 7.8 Success

| Time                                   | What happens                                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| 0 ms                                   | The band stops; the label fades where it is (140 ms); the live region says the success words |
| 140 ms                                 | The check draws in the button (240 ms; shared 9.14)                                          |
| 0 ms (reset only)                      | The sentence on the sky changes to "Password updated. Signing you in." (5.1)                 |
| 400 ms (700 ms after a password reset) | The hand-off starts (7.9). The reset waits longer so the sentence can be read                |

While it runs the panel takes no input. React Native: `withDelay` and `strokeDashoffset`; the system "success" haptic (O200, shared 10.7).

### 7.9 The hand-off into Today

The panel is not replaced by Today: it becomes Today's first card. The form leaves it, the card's face arrives in it, and it travels to the card's place on the layout spring while Today's chrome arrives around it. Then the real card takes over in the same box with the same glass. Times from the start of the hand-off:

| Time   | What happens                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 ms   | The panel is lifted out of the auth layer at its box (`position: fixed`, z-index 6) and animated from its box to the card's box (left, top, width, height) on the layout spring (492 ms). The auth layer fades out (140 ms, default `ease`) under it; the form fades out of the panel (140 ms `linear`). Today's stage light comes up (500 ms `linear`). The phone's top veil returns to 260 px (390 ms). The live region speaks Today's line |
| 120 ms | Today's title, tabs, ring, token row and buttons fade in (240 ms, default `ease`). The card's face fades into the panel (260 ms, `OUT` `cubic-bezier(.22,1,.36,1)`, the script's default). The dock slides in 24 px (from below on the phone, from the left on desktop) on the layout spring                                                                                                                                                  |
| 160 ms | The tokens rise from `translateY(8px) scale(.7)` and opacity 0 on the layout spring, 28 ms apart; the current-client ring fades in with the first                                                                                                                                                                                                                                                                                             |
| 200 ms | The card's chart wipes in (Today 5.4: 520 ms after 120 ms)                                                                                                                                                                                                                                                                                                                                                                                    |
| 412 ms | The card two back rises from under it on the card spring; the card one back follows at 482 ms. Each starts at the top card's box (depth 0: no offset, scale 1) at opacity 0, behind it (`z-index` 10 − depth), and moves to its depth (36 px up and 5.5% smaller per step) on the card spring (440 ms) while its opacity rises over 240 ms (default `ease`)                                                                                   |
| 880 ms | The real card is shown in the same box without a transition and the panel is hidden                                                                                                                                                                                                                                                                                                                                                           |

Sign-in's title and Today's are never on screen together: sign-in leaves first (140 ms), Today's chrome arrives at 120 ms and takes 240 ms to show. The end boxes, measured: (16, 248, 358, 442) at 390x844, (560, 160, 440, 620) at 1440x1000 and (432, 220, 348, 436) at 1100x760, which are Today's top card boxes (Today 2.1, 2.2, 2.3). The script does not hold these numbers: it reads the card slot's box at the moment the hand-off starts, so any size lands on Today's card.

The panel's last content is the card's own face (with no glass of its own), so the swap to the real card cannot be seen. A resize during the hand-off lands it at once.

What it lands on in the file is a still of Today built from Today's own rules and synthetic data; nothing in it is live. **Landing before Today's data (ruled, O200).** Today starts loading the instant sign-in succeeds, which gives it about 1.3 s (the check, then the move). If the data is there the panel lands as the real first card; if not, it lands as Today's card skeleton in the same box, which then hands over as in Today 4.1. The move never waits and never plays twice. If the day is already clear, the panel fades as the hero ring comes in (proposed default, O200; no approved file draws it).

React Native (designer's notes): keep the panel in an overlay above the navigator; `measure()` the card slot on the Today screen; animate `left`, `top`, `width`, `height` with `withSpring({stiffness: 260, damping: 28})`; crossfade its two children; Today's own entrance runs under it; remove the overlay in the spring's completion callback. The panel and the card are the same `BlurView` recipe. On native the route change is the root stack guard's (2.1), so the overlay must sit above it.

### 7.10 Reduced motion

The shared rules (shared 10.6) and, for auth: no deal and no brand rise; the skeleton is simply replaced, the form's blocks fade in over 120 ms; a change of content is a cut with the new content fading in over 120 ms; the sentence changes at once; no shake, no band, no panel resize; the hand-off is a cut with everything in place (Today's chrome, the card, both cards behind, the chart unclipped).

### 7.11 The Google parts

| Moment                             | Trigger                              | Motion                                                          | Reduced motion |
| ---------------------------------- | ------------------------------------ | --------------------------------------------------------------- | -------------- |
| The check of "Remember my email"   | a press                              | the check draws over 240 ms (shared 9.53)                       | shown at once  |
| "Not you?"                         | an email is remembered, or forgotten | opacity over 140 ms                                             | the same fade  |
| The Google button                  | the browser leaves for Google        | opacity to .6; curve and duration not specified (open point 19) | the same       |
| A wrong password on "Is this you?" | the answer                           | the field's shake (7.4)                                         | as 7.10        |

Haptics and sound: none.

## 8. Interactions and keys

### 8.1 Pointer and touch

| Gesture | Where                         | Result                                                           |
| ------- | ----------------------------- | ---------------------------------------------------------------- |
| Tap     | Anywhere in a field well      | Focuses its input                                                |
| Tap     | The code cells                | Focuses the one hidden input, caret at the end                   |
| Tap     | Reveal                        | Shows or hides the password, focus back in the field             |
| Tap     | Primary                       | Submits (7.4); ignored while waiting                             |
| Tap     | "Forgot password?"            | Forgot password (7.6)                                            |
| Tap     | "Create coach account"        | Create account                                                   |
| Tap     | "Sign in" / "Back to sign in" | Sign in                                                          |
| Tap     | "Resend code"                 | Resend (5.7); ignored while resending                            |
| Paste   | Code input                    | Digits only, the first six, cells fill 28 ms apart (shared 9.13) |

While a submit waits, every button and link in the panel does nothing, except while the check's box
shows: then the links to another form work (5.12).

### 8.2 Keyboard

| Key             | Result                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| Enter           | Submits the form (a real form with a submit button; the browser's own validation is off)                       |
| Tab / Shift-Tab | Normal order: each field, its reveal button after its input, "Forgot password?", the primary, the footer links |
| Space           | Presses the focused button                                                                                     |

No other shortcut. On native the app's focus chain (`useFocusChain`, `submitKey: 'go'`, `login/index.tsx:73-78`) gives the same order and submits from the last field.

## 9. Accessibility

| Element               | Name, role or state                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Sentence              | The page's heading (`h1`)                                                                                               |
| Panel                 | Labelled by the sentence; focusable by script only (`tabindex="-1"`)                                                    |
| Each form             | A real form, browser validation off                                                                                     |
| Field                 | Its `label`; `aria-required="true"` when required; `aria-describedby` its helper or error line; `aria-invalid` on error |
| Required asterisk     | Hidden (`aria-hidden`); the input carries the state                                                                     |
| Code input            | Labelled "Verification code"; the cells are hidden                                                                      |
| Reveal                | "Show password" / "Hide password", `aria-pressed`                                                                       |
| Primary while waiting | `aria-busy="true"`                                                                                                      |
| Icons                 | Hidden                                                                                                                  |
| Skeleton              | Hidden                                                                                                                  |

**Two regions.** A polite live region says: the waiting words on submit, the new sentence on a change of content, "Signed in.", "Account created.", "Password updated. Signing you in.", "A new code is on its way.", and Today's line at the hand-off. An alert region says: the field errors ("N problems. " first when more than one) and a notice's sentence.

**Touch targets:** links at least 44 tall, the reveal button 44 by 44, buttons 56, the footer row 48, the code input 56 tall across the full width.

**Contrast** (the designer's computed figures, round 1; round 2 changed no colour but added the asterisk; shared 12 has the form parts):

| Pair                                                   | Light | Dark | Needs |
| ------------------------------------------------------ | ----- | ---- | ----- |
| Wordmark and sentence on the sky, phone (full veil)    | 9.85  | 8.23 | 4.5   |
| Wordmark and sentence on the sky, desktop (round veil) | 8.92  | 6.08 | 4.5   |
| Notice icon (amber) in a well                          | 5.18  | 8.52 | 3     |

The desktop figure was computed for round 1's layout (tops aligned); round 2 centres the brand on the panel, which moves the brand on the sky. Not recomputed.

**The Google parts.** "Not you?" is named "Not you? Forget this email". The checkbox is named by its words. The Google button is named by its words; its mark is hidden from assistive technology. Said aloud, politely, and drawn nowhere: "Opening Google." when the browser leaves, "Email forgotten." after "Not you?", "Google connected. Signed in." after "Is this you?". Contrast of Google's own button colours was not measured here: they are Google's values.

## 10. Data mapping and API changes

Rule (ruling O178): only what the database already holds. An API may change or be added; no new table, column or feature. The committed OpenAPI spec (`packages/contracts/openapi/openapi.v1.json`) has no `/v1/auth/*` paths; the contract is the route file (`apps/api/src/routes/auth.ts`), its body schemas (`apps/api/src/schemas.ts:357-391`) and the client (`packages/contracts/src/client.ts:236-270`). The client's `ApiError` carries the problem `code` and `requestId` (`client.ts:15-26`).

### 10.1 Calls

| Prototype action          | Call                                                                                                                                     | Body (server rules)                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Sign in                   | `POST /v1/auth/login` (`auth.ts:47-68`)                                                                                                  | `email` (a valid email, at most 320), `password` (8 to 200) (`schemas.ts:357-360`)                               |
| Continue                  | `POST /v1/auth/signup/coach/start` (`auth.ts:114-143`)                                                                                   | `name` (1 to 120), `email`, `phone` (7 to 32), `password`, `joinCode` (4 to 16, optional) (`schemas.ts:365-372`) |
| Verify and create account | `POST /v1/auth/signup/coach/confirm` (`auth.ts:145-175`)                                                                                 | `email`, `code` (six digits) (`schemas.ts:374-377`)                                                              |
| Resend code (sign-up)     | `POST /v1/auth/signup/coach/resend` (`auth.ts:177-199`)                                                                                  | `email`                                                                                                          |
| Send code                 | `POST /v1/auth/password/forgot` (`auth.ts:201-215`); always `ok`                                                                         | `email`                                                                                                          |
| Resend code (reset)       | `POST /v1/auth/password/forgot` again (new control, existing call)                                                                       | `email`                                                                                                          |
| Update password           | `POST /v1/auth/password/reset` (`auth.ts:217-240`), then `POST /v1/auth/login` with the new password (`forgot-password/index.tsx:53-54`) | `email`, `code`, `newPassword` (8 to 200) (`schemas.ts:387-391`)                                                 |

A code lives 10 minutes and allows 5 tries (`packages/modules/src/identity/otp.ts:8-9`). A completed reset also clears the account's sign-in back-off (`auth.ts:237-238`).

### 10.2 States and their API outcomes

| State                   | Outcome                                                                                                                                                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrong credentials       | 401 `INVALID_CREDENTIALS` (`auth.ts:63-65`)                                                                                                                                                                                                    |
| Rate-limited            | 429 `RATE_LIMITED` from the per-IP limiter (10 a minute, `apps/api/src/app.ts:73`)                                                                                                                                                             |
| Locked out              | 429 `RATE_LIMITED` from the per-account back-off (`auth.ts:53-58`; `apps/api/src/rate-limit.ts:81-126`): after 5 failures with no 15-minute gap, attempts are refused for 1 minute, doubling, at most 15 minutes. Needs the API change in 10.4 |
| Server trouble          | 5xx, with the problem body's `requestId` as the reference                                                                                                                                                                                      |
| Can't reach GymOS       | No response (the client's transport error; `login-failure.ts:42-51`)                                                                                                                                                                           |
| Duplicate email / phone | 409 `EMAIL_TAKEN` / `PHONE_TAKEN` (`auth.ts:133-140`)                                                                                                                                                                                          |
| Code wrong              | 401 `OTP_INVALID` (confirm `auth.ts:159`, reset `auth.ts:228`)                                                                                                                                                                                 |
| Code expired            | 401 `OTP_EXPIRED` (confirm `auth.ts:160`, reset `auth.ts:229`)                                                                                                                                                                                 |
| Success                 | Tokens (`respondWithTokens`), then `/`                                                                                                                                                                                                         |

### 10.3 Outcomes the prototype does not draw

| Outcome                                                             | Where                                         | What the code shows today                                                   |
| ------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------- |
| 400 `INVALID_PHONE`                                                 | Sign-up start                                 | "Enter a valid phone number (E.164 or local PK)." on Phone                  |
| 400 `INVALID_JOIN_CODE`                                             | Sign-up start and confirm                     | "That join code is invalid." on the join code                               |
| 401 `OTP_LOCKED` (five wrong codes; `otp.ts:120-136`)               | Confirm, reset                                | The combined code sentence                                                  |
| 401 `OTP_NOT_FOUND`                                                 | Confirm, reset, sign-up resend                | The combined sentence; resend: "Could not resend code. Start signup again." |
| 409 `EMAIL_TAKEN` / `PHONE_TAKEN` at confirm, 400 `INVALID_PAYLOAD` | Confirm                                       | The combined code sentence                                                  |
| 404 `USER_NOT_FOUND`                                                | Reset                                         | The combined code sentence                                                  |
| 429 `RATE_LIMITED`                                                  | Sign-up start, confirm, resend, forgot, reset | "Too many attempts. …" as a form message                                    |
| 422 `VALIDATION_FAILED` (for example an email the server rejects)   | Every call                                    | Sign in: "Sign-in failed (error 422)."; others: the API's title             |

**Their words and places (ruled, O200)**, every sentence (proposed default, O200; no approved file draws it):

| Outcome                                        | Where               | Words                                                                                     |
| ---------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| `INVALID_PHONE`                                | under Phone         | "Enter a valid phone number, with the country code."                                      |
| `INVALID_JOIN_CODE`                            | under Gym join code | "That join code doesn't match a gym. Check it with your gym."                             |
| `OTP_LOCKED` (five wrong codes)                | under the cells     | "Too many wrong codes. Send a new one."                                                   |
| `OTP_NOT_FOUND`                                | under the cells     | "That code is no longer valid. Send a new one."                                           |
| `USER_NOT_FOUND` at reset                      | under the cells     | "That code doesn't match. Check it and try again." (never says whether an account exists) |
| 429 at sign-up, confirm, resend, forgot, reset | notice, `clock`     | "Too many attempts. Try again in a few minutes."                                          |
| A failed resend                                | notice              | "We couldn't send a new code. Try again."                                                 |
| The check failed or couldn't run               | notice, `warn`      | "We couldn't check that you're a person. Try again."                                      |
| 422 `VALIDATION_FAILED`, 400 `INVALID_PAYLOAD` | notice              | "Something in the form wasn't accepted. Check it and try again."                          |
| Any other error                                | notice, `warn`      | "GymOS is having trouble. Try again in a minute." with the reference line                 |
| `EMAIL_TAKEN` or `PHONE_TAKEN` at confirm      | back to the details | that field's existing "already exists" sentence                                           |

### 10.4 Changes needed

**The split messages** (his pick, "Split them (Recommended)"):

1. **"Code wrong" and "code expired": a client change only.** The API already tells them apart: `OTP_INVALID` and `OTP_EXPIRED` on confirm and on reset (`auth.ts:158-161`, `227-229`), carried in `ApiError.code`. The client collapses them into one sentence (`signup/index.tsx:83-90`, `forgot-password/index.tsx:61-65`). The build maps the code to the two sentences in section 6.
2. **"Locked out" and "too many tries": a small API change, no database change.** The login route answers the same 429 `RATE_LIMITED` whether the per-IP limiter or the per-account back-off refused (`auth.ts:53-58`). The change: answer the account back-off with its own problem code, and keep `RATE_LIMITED` for the per-IP limit; the client maps each to its notice (`login-failure.ts:32-34`). The back-off already lives in the existing `rate_limits` table (`packages/db/src/schema/ops.ts:75`; `rate-limit.ts:95-126`), so no table or column changes. Ruled (O200): the new problem code is `ACCOUNT_LOCKED` (proposed default, O200; no approved file draws it), and the answer also carries the remaining wait. The notice then reads "... Try again in {N} minutes, or reset your password.", minutes rounded up, "in 1 minute" for the last one, no ticking countdown; with no time in the answer, "in a few minutes". The owner's brief describes both splits as needing the API change; per the code, only this one does.

**Owed API work (ruled, O200). None of it needs a database change.** (1) The account back-off answers `ACCOUNT_LOCKED` with the remaining wait (above). (2) Possibly, for "Edit details": if the server refuses a second sign-up start for the same email, it must accept one (not verified; open check).

**Client changes the prototype needs (no API change):**

- Submit stays enabled; missing fields get their sentences (5.3). Today every form disables its button (`login/index.tsx:135`, `signup-details-form.tsx:126`, `signup-otp-step.tsx:36`, `forgot-request-form.tsx:38`, `forgot-reset-form.tsx:57`).
- Editing a field withdraws its own error. Today the wrong-credentials sentence stays until the next submit (`login-failure.ts:77-79`).
- Failures that are not about a field move from a red line into the notice well (5.4).
- "Resend code" on the reset step, calling the existing forgot request; "A new code is on its way." after any resend (today a resend shows nothing on success).
- The email carried between sign in, forgot and reset (7.6).
- The code input loses `maxLength={6}` (`otp-code-field.tsx:29`); the filter alone keeps six digits.
- The code step's "sent to {email}" moves from the heading into the panel's info line, and the sentence on the sky stays the form's sentence.
- The headings, eyebrows, footer line, hero column and theme toggle in section 2.5 go (section 11).

## 11. What was left out, and why

| Left out                                                                              | Why                                                                                                          |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| The photograph and the split layout (`auth-split-layout.tsx`, `auth-hero-column.tsx`) | Replaced by the sky                                                                                          |
| The tracked-caps eyebrows ("COACH" and the others)                                    | The S01 spec already removes them; the sentence on the sky does their job                                    |
| The code's theme toggle on the auth screen (`auth-form-column.tsx:22`)                | Replaced by the light and dark switch (O201, 5.6)                                                            |
| "Pilot build · Pakistan region" (`login/index.tsx:154-156`)                           | A build note, not something a coach acts on. Open point 2                                                    |
| (Was left out) A way back from the sign-up code step to the details                   | The code has none; whether starting sign-up twice with the same email is allowed was not known. Open point 3 |
| Biometrics                                                                            | Not in the code. Sign in with Google and "Remember my email" were added by O624 (5.9 to 5.11)                |
| Auto-submit when the sixth digit lands                                                | Not in the code                                                                                              |
| A countdown on the rate limit and the lock-out                                        | The server does not send the wait                                                                            |
| `maxLength` on the code input                                                         | It cut a pasted "123 456" to "123 45" before the digits were filtered                                        |
| "optional" beside the join code, "required" beside other labels                       | The owner's rule: an asterisk on required fields only (section 12)                                           |

## 12. His words, and the rulings this design records

His first round of feedback:

> "some feedback on auth screens:
>
> - for form fields that are required use red esterick \* instead of required label
> - the alignment of left vs right design seems a bit off. need to polish it. the form card goes below the viewport when there are multiple errors specially on the signup screen"

After the fixes:

> "just the required fields should get the esterick no need to show optional labels in optional fields thats understood by convention. rest looks good. move on to next"

His picks on the designer's questions:

- Split messages: "Split them (Recommended)" (section 10.4).
- Required marking: first "Keep 'required' on every field", then replaced by his words above. Final rule, for every form in the product: a red asterisk after the label of a required field; nothing on an optional field; the input itself still tells a screen reader it is required (shared 9.11).
- Desktop layout: he answered "Let me review the design first", then approved with "rest looks good". So the pair layout stands as built (section 3.3).

Recorded in [`../../rulings.md`](../../rulings.md): O190 (the required-marking rule; his later words replace his first pick), O191 (the split messages) and O192 (the auth approval). Earlier rulings this design follows: O178 (only what the database can back), O182 (the Glass Deck language, auth first), O184 (all screens designed before any is built), O186 (no reviewer agent for a mock).

**Google, "Is this you?" and "Remember my email" (O624).** Asked four things, he answered:

- Where the Google button sits: "Below the form, both screens".
- Its corners: "Ours, 16 px (Recommended)".
- "Remember my email" and "Not you?": "As drawn (Recommended)".
- "Is this you?", the new person and the new sentences: "Approve, name editable (Recommended)". So on the new-person screen the name can be edited and only the email is locked.

## 13. Acceptance

Layout and type match the prototype to the pixel on each platform at 390x844, 390x664 and 1440x1000. Motion matches the values here and recorded clips of the prototype. Glass is judged by eye against the prototype, per platform (ADR-0022). Android below 12 gets solid surfaces.

## 14. Notes on the file

### 14.1 Where the designer's round-1 notes and the file disagree

The file wins in each case:

- Required marking: the notes put "required" beside every label and "optional" beside the join code; the file has the red asterisk on required fields and nothing on the optional one.
- Desktop: the notes put the statement and panel "tops aligned" at 26% of the height (`--atop: clamp(96px, 26dvh, 280px)`); the file centres the pair in the window and the statement on the panel (`align-items: center`, padding `safe-top + 32px`). The desktop `--atop` is still declared but no desktop rule reads it.
- The phone fit rule is new in the file; its comment says a 16 px floor, its code 24 (section 4).
- The notes' hand-off after a reset is 700 ms; the file uses 700 ms by hand and 1400 ms in the state list's "Reset done" preview.
- The notes' desktop contrast figure for the brand was computed for the tops-aligned layout (section 9).

### 14.2 Behaviours of the file to know before building

- **Focus jumps when an error is withdrawn** (not built, O200, 7.7). Editing a field with an error re-runs the error check for the others, which sends focus to the first field that still has one. Measured: on sign-up with four errors, typing one letter in Full name moves focus to Email, and the next letter lands there. The alert region also repeats the remaining errors, and the same call re-runs the 240 ms error-line animation on every remaining error line on each keystroke (`if(m&&ready)anim(p,…)`), so a build copying it would flicker. Open point 6.
- **On a change of content the panel animates its height only** (not built: the fit and the top edge run on every change, O200, section 4). The top edge is carried only for changes inside a form (shared 9.10). On desktop, where the panel is centred, a change of content moves its top edge at once while the height animates. The owner's note that the resize carries the top edge describes changes inside a form. Open point 9.
- **The phone fit runs only for changes inside a form** (not built, O200, section 4). After a fit, a change of content keeps the raised padding until the next change inside a form, and a content that is taller than the screen on arrival (sign-up at 390x664) is not fitted. Open point 9.
- The prototype's stand-in waits (900 ms for an answer, 700 ms for a resend and for loading) and its three failing values ("wrongpass", "000000", "taken@example.com") are not the design.

## 15. React Native equivalents, in one place

From the designer's notes, kept where the file agrees: the deal on the card spring's curve, `withTiming` 440 ms with `Easing.bezier(.3, 1.4, .5, 1)` (the notes' `withSpring({stiffness: 220, damping: 18})` does not match it; shared 10.1); layout and the panel `withSpring({stiffness: 260, damping: 28})`; controls `withSpring({stiffness: 380, damping: 32})`; fades `withTiming`; press `Pressable` plus `withSpring`; the content exchange as keyed children with `exiting` and `entering` under an animated height; field focus `interpolateColor`; reveal and the success check `strokeDashoffset` through `useAnimatedProps`; the code one hidden `TextInput` with `textContentType="oneTimeCode"` over six `Animated.View`s; the waiting band `withRepeat(withTiming)` on a `LinearGradient`; the shake `withSequence`; the hand-off an overlay above the navigator, `measure()` and a spring on its box; reduced motion `useReducedMotion()`. Web-only techniques and their stand-ins: `:has()` for the focused well → a focus state in React; animating `height` and the box → Reanimated layout values; `backdrop-filter` → expo-blur `BlurView`; `linear()` → a real spring; `dvh` → the window height from `useWindowDimensions` less the safe areas.

## 16. Open points

For the owner. Each says what is missing and the prototype's current choice.

**The designer's questions (all ruled on 2026-12-05, O200 and O201):**

1. **A theme toggle on the auth screen.** Ruled (O201): a light and dark switch (5.6); its exact look is owed to the next auth prototype round.
2. **The "Pilot build · Pakistan region" footer line.** Ruled (O200): left out.
3. **A way back from the code step.** Ruled (O200): "Edit details" (5.6). Open check: whether the server accepts a second sign-up start for the same email.
4. **The hand-off before Today's data.** Ruled (O200), 7.9.
5. **The wrong-password shake.** Ruled (O200): kept, 6 px, once, also on a wrong code.

**Found while writing this doc:**

6. **Focus on withdrawing an error.** Ruled (O200): the jump is a defect, 7.7.
7. **The lock-out's wait and the new code's name.** Ruled (O200): `ACCOUNT_LOCKED` with the remaining wait, 10.4.
8. **The undrawn outcomes.** Ruled (O200), words in 10.3.
9. **The fit and the top edge on a change of content.** Ruled (O200), section 4.
10. **Loading.** Ruled (O200), 7.1.
11. **768 to 1023 px.** Ruled (O200): the phone layout at 520, 3.5.

**Raised while filling the docs' gaps (not in the prototype):**

12. **The links' underline on native:** the underline's 4 px offset and `rule` colour cannot be set on React Native (and its colour not on Android); the recipe is not specified (5.6).
13. **The soft keyboard on the phone:** which field stays in view when the keyboard covers the lower half, whether the fit rule (section 4) runs, and whether the panel moves, per platform (shared open point 26).
14. **Native autofill:** the iOS strong-password and password-manager overlays on native fields (the web keeps the browser's autofill colour in the well's shape, shared 9.11, which wins over the prototype here): accept the native look, or override it.
15. **The strong link's hover:** its hover rule sets `ink`, which it already is, so it shows no hover change (5.6). The file does this; keep or change is the owner's call.
16. **The desktop brand during a panel resize:** on desktop the brand block is centred on the panel, so when the panel changes height on the one spring that carries its top edge (O200, section 4) the brand would re-centre at once while the panel glides. Whether the brand rides the same spring is not specified; the likely answer is that it does. Owed to the next auth prototype round.
17. **The theme switch on a 390 px phone (O201):** estimated, not measured: centred on the wordmark line, the control may overlap the sentence row ("Sign in to your coaching workstation."). Check its placement in the next auth prototype round.
18. **The locked field in the tab order** (5.11). Not specified in the prototype.
19. **The Google button's fade while the browser leaves** (7.11): curve and duration. Not specified in the prototype.
20. **Google's mark.** The file's mark is a stand-in; the build takes Google's own file (5.9).
21. **The Google states that were not measured** (section 6): their heights at 390 and at 1440.
22. **Not checked by anyone for the Google parts:** the app itself (it was not run); a real phone; Safari and Firefox; a screen reader's speech; Google's brand check of the 16 px corners, for which a small risk was stated to the owner.

**Not checked by anyone:** Safari; a real iPhone (safe areas, the keyboard pushing the page, the one-time-code suggestion, `:has()`, `dvh`, animating `height` on blurred glass); screen readers (labels, `aria-invalid`, `aria-describedby` and the two regions were only read as attributes); password managers and browser autofill (the autofill shape was checked in Chrome, B18); 768 to 1023 px; right-to-left. From the designer's notes, also unchecked: Firefox, landscape phones, 320 px width, 200% zoom, offline fonts, and the motion's feel on a device (it was sampled as stills under a script-driven clock). The contrast figures are computed from the tokens, not sampled from pixels.
