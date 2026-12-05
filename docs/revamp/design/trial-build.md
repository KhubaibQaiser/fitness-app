# Trial build: Today in the Glass Deck design, with the native spike

Status: **superseded by [`build.md`](build.md)** (O202). The trial was run once and set aside; its code is not used, and its native-spike questions are now part of the build's log (`build-log.md`). Kept as the record of the trial. Originally: a brief for one coding agent, to be run on any machine with this repo checked out. It is an experiment the owner asked for, not the start of the build phase (ruling O184: all screens are designed before the build starts). Nothing in it is pushed, opened as a pull request or merged unless the owner says so on that machine.

## Why

The owner's words: "spin up a new builder with sonnet to implement Today page in the code/app to see how it will look actually when implemented in desktop and in a mobile device (ios simulator to begin with). no need for reviews or anything just one shop implementation with sonnet just to check how good the design docs are and what a good coding agent like sonnet can achieve and how close pixel perfect it can implement the design. i know that shared components will be needed first but go for minimal required to implement the Today page. no compromise on the code and ui ux quality though. no reviewer i will review manually myself. just share a link or localhost when youa re done for my review."

He later chose to run it on another machine and to fold the native spike into it. So the run answers three questions:

1. How good are the design docs? (Every time the agent has to open the prototype or guess is a doc gap.)
2. How close to pixel-perfect can a good coding agent get in one pass?
3. Can React Native build the glass, the fonts and the card motion well enough? (The docs' audit found the native guidance untested, and one native value measurably wrong.)

## The design, and the rule for using it

- `docs/revamp/design/README.md`: direction, the owner's words, the hard rules, how to build from the docs.
- `docs/revamp/design/shared/design.md`: every shared part, with values and motion.
- `docs/revamp/design/today/design.md`: the Today screen.
- `docs/revamp/design/today/prototype.html` (the same file is at `docs/revamp/screens/today.html`): the approved moving prototype. It wins where the text and the file disagree.
- `docs/adr/0022-glass-deck-design-language.md`: the accepted decision and its limits.

The rule of the experiment: build from the two `design.md` files first. Open the prototype only when a doc does not give what is needed or is unclear, and each time write down what was being looked for and which section should have had it. Record contradictions between docs, and between a doc and the prototype, the same way. Do not skip this log and do not pad it.

## What to build

The real Today screen (web and iPhone from the one codebase), in the Glass Deck design, replacing the current Today screen on a trial branch. Build only the shared parts Today needs (tokens, sky, glass surface, segmented control, dock, buttons, avatar token, week ring, sheet, empty note, skeleton, motion helpers), where the repo keeps shared UI, to the standard of a real kit part. Read `AGENTS.md` first: it is this repo's contract. The repo also enforces React structure rules (one component per file, logic in `use-*.ts` hook files, direct imports and no barrel index files, named exports).

Everything in `today/design.md` is in scope: phone and desktop, light and dark, loading, populated, empty filter, day cleared, many clients, the card front and back with its flip (phone only), the stack, the throw gestures with their thresholds, the detail pane on desktop, opening the existing check-in flow (do not redesign that flow), the done moment, the ring's flight, count roll, filter re-flow, press feedback, keyboard on desktop, reduced motion, accessibility. Motion is the point of the design: build every moment with the documented values. No placeholder styling, no skipped state, no swallowed errors, no dead code.

Android is out of scope for this run.

## Data

The owner's rule: "keep any ui element that can be implemented using the data in the backend/db (updating apis or adding new apis is fine), but completely new feature including db changes on the backend is not acceptable." So no migration and no schema change.

- Already in `GET /v1/today`: client name, the reason, latest weight, coach, the week's done and total, counts per group.
- In the database, needing an API change only: the weigh-in series (`vitals`), dated coach notes (`coach_notes`), plan version, state and published date (`meal_plans`). Choose how the card gets them, build it properly on the API side with tests and the OpenAPI spec regenerated, and say what was chosen.
- The card line "Nobody has reviewed it yet." has no data behind it. The owner ruled to keep the line and add a reviewed state later (O187): render it as designed and list it as owed backend work.
- "Due today" and "plans blocked" are card kinds in the same deck (O188); their look is not drawn: use the documented card with the right words and say so.

His choice for how the build gets its data for review: a real local API and a local scratch database (not a fixture server). The app's sign-in on a local instance uses a throwaway value that is never shown to anyone, the owner included, and is never written into a file that is committed, a log, a message or a screenshot.

## The native spike (iPhone simulator)

Prove, and measure where a number is possible:

1. Glass: `expo-blur` (or the platform's own glass effect) for far, near and top glass against the sky, compared side by side with the web build and the prototype. Find the blur intensity, tint and saturation that match each depth level, in light and dark, and record them.
2. The light edge, inner highlight and soft shadow of a glass panel in React Native, compared with the web recipe.
3. Fonts: the design uses Onest and Schibsted Grotesk. They are not in the repo. The web can load them from Google Fonts; the phone needs font files. Adding them means new dependencies: ask the owner before adding any, and until then report what the system font looks like in their place. Check weight 650 and line-height parity once they are in.
4. The card: dragging a blurred card with the finger, the throw with its release velocity, the spring back, and the 3D flip with the frozen-backdrop swap while it turns. Record frame rate (the simulator's and, if a device is at hand, a real iPhone's), and whether the swap is visible.
5. The done moment and the ring's flight as layout animations.
6. Reduced motion and the solid-glass fallback.

Write every tested value that differs from, or is missing in, `shared/design.md` and `today/design.md` into the report, as a table of "doc says / tested value / where to put it", so the docs can be corrected.

His choice on the simulator app: rebuild it if the design needs a native rebuild.

## Limits that are not negotiable

- Never read an environment file or any other secrets file. Never print environment variables. No secret, token or password in code, logs, commits or messages.
- Local instances only. Never the deployed site, the deployed database or deployed logs. If a database address in the checkout points at a remote database, never use it. Never start the migrate workflow.
- Delete nothing that is not your own new file. Stop servers you start by process ID.
- Git: a local trial branch; commits as the repo's user with plain messages and no co-author trailer and no generated-by line. Do not push, open a pull request or merge unless the owner says so there.
- New dependencies need the owner's word first (the fonts above are the known case).
- If a guard, a commit gate or a permission check blocks an action, stop that action and report it; do not retry it another way.
- No reviewer agents.

## What done looks like

1. Web: Today in the new design on realistic local data at a localhost address, servers left running, with the exact address and one command each to restart them.
2. iPhone simulator: the app left open on Today in the new design on the same data.
3. The repo's format, lint, typecheck and tests pass for what was touched; say exactly what was run and what was skipped.
4. Evidence in a folder outside git: the build beside the prototype at 390x844 and 1440x1000, light and dark, for the populated state, the card back, the empty filter and the day cleared state; frame sequences or recordings of the flip, a throw and the done moment on web and on the simulator. Look at each animation midway, not only at its ends.
5. A report: what was built and where; the data choice; every time the prototype had to be opened or a value guessed, with the doc section that should have answered it; contradictions found; measured differences from the prototype (measure the key boxes on web at both sizes); the native spike's table of tested values; what is not built or not working; what could not be verified; how long it took and how much of that went to missing information.

One pass, start to finish. Stop only for a block named above.
