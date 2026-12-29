# GymOS UI/UX revamp: program spec

Status: **accepted**. The owner approved ADR-0018 to ADR-0021 on 2026-11-23. The owner's rulings are recorded in [`rulings.md`](rulings.md).

This folder is the single source of truth for the revamp track. Every revamp PR names the task id it delivers (for example `F3` or `S06`) and links the task's section here.

## 1. Goal

Make the coach app truthful, fast and distinctive on web, iOS and Android:

- **Truthful:** status, dates, units and adherence agree everywhere; no dead ends.
- **Fast:** phone LCP of 2.5 s or less on a cold load; no long task over 200 ms on the roster at 500 clients.
- **Distinctive:** the Glass Deck language ([`design/`](design/README.md), O182, ADR-0022 accepted, O189), which replaces the Floodlight look, chrome-only glass and the "Pressed, not bounced" motion where they differ.

Nutrition safety rules do not change: numbers come only from Layers 1–2, publish is always a human, and allergens are hard-filtered and post-checked.

## 2. Non-goals

- No client or member app. No new product features beyond what the task specs list. Extras go to the README's future work.
- No Urdu translation in this track. The layout is made RTL-ready (logical properties, Urdu font stack, per-locale line height), but translated strings are future work.
- No change to Layer 1–3 behaviour or to the publish rules.

## 3. Evidence and references

| What                                                       | Where                                                                                                                                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Audit report (screens, verdict, IA, directions, decisions) | [artifact](https://claude.ai/artifact/6kqJfdnEayt5dLkbgyKwUn) (owner-only), full notes in [`reference/critique.md`](reference/critique.md)                                                       |
| Design research (patterns, libraries, transitions)         | [`reference/research.md`](reference/research.md)                                                                                                                                                 |
| Tokens, colour theory, glass, type                         | [`reference/tokens.md`](reference/tokens.md), [`reference/tokens.floodlight.json`](reference/tokens.floodlight.json), [explorer](https://claude.ai/artifact/5CtV8ocVdgxBLyjXdsrL7a) (owner-only) |
| Motion system and per-widget catalogue                     | [`reference/motion.md`](reference/motion.md), [gallery](https://claude.ai/artifact/LXhg7Dni3NLU8X5HgzqgvS) (owner-only)                                                                          |
| Performance baseline and ranked fixes                      | [`reference/perf-baseline.md`](reference/perf-baseline.md), [report](https://claude.ai/artifact/XdpFBdPKfKyxdZjQMQchkR) (owner-only)                                                             |
| Upgrade spikes                                             | [`reference/upgrades.md`](reference/upgrades.md)                                                                                                                                                 |
| Android measurement kit                                    | [`scripts/perf/android/`](../../scripts/perf/android/)                                                                                                                                           |

`reference/` files are snapshots from 2026-11-23. The artifact links are private to the owner; everything a builder needs is in `reference/`. Where they recommend Gym Floor Print, the rulings override them with Floodlight.

## 4. Phases and dependency graph

Order since 2026-12-24 (O547): finish the web app until it is production ready, stop and report to the owner, then a code health round (code quality, folder structure and file names by the Outerkit rules). Mobile work waits for the owner's word, also where the graph or a task below shows it earlier. Since 2026-12-25 the front-end part of that round runs beside the web work, which still goes first ([`docs/quality/plan.md`](../quality/plan.md)).

```mermaid
flowchart LR
  subgraph P0[Phase 0: docs]
    D0[This folder + ADR-0018..0021]
  end
  subgraph P1[Phase 1: upgrades and truth fixes]
    U1[U1 Next 16.4.6] --> U2[U2 patch/minor] --> U3[U3 Expo SDK 58] --> U4[U4 Tamagui 3 + icons]
    B[B1-B6 truth and shell fixes]
  end
  subgraph P2[Phase 2: foundation]
    F1[F1 tokens + runtime tenant] --> F2[F2 type, RTL, formatters]
    F1 --> F3[F3 glass]
    F1 --> F4[F4 motion + haptics]
    F2 & F3 & F4 --> F5[F5 component kit]
    F2 & F4 --> F9[F9 charts]
    F5 --> F6[F6 navigation shells]
    F6 --> F10[F10 client shell]
  F7 --> F10
    F1 --> F8[F8 illustrations + images]
    F7[F7 data lane, slices F7.1-F7.9]
  end
  subgraph P3[Phase 3: screens, parallel]
    S01[S01 Auth] & S02[S02 Today] & S03[S03 Clients] & S10[S10 Tools and guides] & S11[S11 Account] & S12[S12 Inbox and 404]
    S04[S04 Hub overview + profile] & S05[S05 Progress] & S06[S06 Plan] & S07[S07 Check-in] & S08[S08 Intake] & S09[S09 Task sheets]
  end
  subgraph P4[Phase 4: QA]
    Q[Q1-Q5 visual, perf, a11y, devices, release]
  end
  D0 --> U1
  D0 --> B
  B --> U4
  U4 --> F1
  U2 --> F7
  F7 --> F6
  F6 --> S01 & S02 & S03 & S08 & S10 & S11 & S12
  F10 --> S04 & S05 & S06 & S07 & S09
  F9 --> S04 & S05 & S06 & S07 & S08
  F8 --> S01 & S02 & S12
  P3 --> Q
  Q --> L1[L1 illustration redraw, after Q5]
```

- **Phase 1 has two lanes.** The upgrades are serial (each rebases on the last). The six truth and shell fixes ([`15-fixes.md`](15-fixes.md)) run in parallel with U1–U3 because they touch different files; all of them merge before U4 starts, because U4's codemod rewrites style props across the tree.
- **Phase 2 runs F1 first.** F2, F3, F4 and F8 then run in parallel, because they own different folders (§6). F5 starts when F2–F4 have merged, F9 when F2 and F4 have. F6 follows F5 and the F7.1 and F7.2 slices, and F10 follows F6 and F7.3. F7 (API and contracts) runs from U2 onwards in parallel with everything, one slice per PR.
- **Design every screen first, then build (rulings O184), until O202.** Since O202 the build has started with Today and its shared parts ([`design/build.md`](design/build.md)), for screens whose design docs are on `main`, while the remaining screens are designed in parallel. Each screen is prototyped in the Glass Deck language ([`design/`](design/README.md)), approved by the owner, and given its own `design.md`. Building starts once the set is designed, and a device spike runs before it (O185). This replaces O149's one-screen-at-a-time order. When building starts, a screen still merges only on the owner's approval of its built screenshots (O149). A screen also waits for its F7 slice (listed in its spec). S04–S07 and S09 also wait for F10.
- **After the track:** L1 redraws the illustrations (rulings O6). It is low priority and swaps art behind F8's exports, so no screen changes.
- **Prototypes run ahead of the builds (O184).** It replaces O149's rule that no mock runs ahead. Today's design is locked as Glass Deck (O182); ADR-0022 records the language, accepted (O183, O189).

## 5. Roles and loop

```mermaid
sequenceDiagram
  participant P as Parent (coordinator)
  participant B as Builder (Opus)
  participant O as Owner
  participant R as Reviewer (Sonnet)
  P->>B: task brief (spec section, owned paths, done conditions)
  B->>O: mock (visual tasks only)
  O-->>B: approve / change
  B->>B: test first, build, verify locally
  B->>P: PR ready (branch, screenshots, verification log)
  P->>R: diff + spec section (no builder reasoning)
  R-->>P: findings
  P->>B: fix list (until clean)
  P->>P: CI green, rebase, merge (merge commit)
  P->>O: status board update
```

The parent agent:

- keeps [`status.md`](status.md) current;
- assigns tasks;
- owns the two change lanes (§6);
- serialises merges in dependency order;
- rebases waiting branches after each merge;
- stops a builder that edits paths it does not own.

Builder and reviewer briefs follow [`agents.md`](agents.md). The diagram shows R10's models, which no longer hold. Design agents run on Fable 5.2 at medium effort and follow the approved Today screen; docs and builds run on Opus; no reviewer agent for a mock, which the owner reviews himself (O186, which replaces O163).

## 6. File ownership and change lanes (conflict prevention)

| Owner                 | Paths                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1–U4 (one at a time) | `package.json` files, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `apps/mobile/app.json`, config files the upgrade guides name, plus the code fixes each U section lists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| B1–B6                 | The files each fix names in [`15-fixes.md`](15-fixes.md); no two B tasks share a file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| F1                    | `packages/ui/src/tamagui.config.ts`, `packages/ui/src/breakpoints.ts` (the width ranges, O8), `packages/platform/src/theme-mode*`, `packages/ui/src/tokens/**` (new), `packages/ui/src/theme/**` (new), `infra/tenants/pilot.json` and the tenant manifest loader (CODEOWNERS), `docs/design-system-reference.md`, plus the provider files the runtime theme needs (`packages/app/src/provider/**`, `apps/web/components/next-tamagui-provider*`, the theme part of `apps/mobile/src/mobile-providers.tsx`)                                                                                                                                                                                                                                   |
| F2                    | `packages/ui/src/components/typography.tsx`, `packages/ui/src/fonts/**` (new), font loading in `apps/web/app/layout.tsx`, `apps/mobile/src/mobile-providers.tsx` and `apps/mobile/src/use-font-gate.ts` (new; O106), `packages/app/src/lib/format/**` (new: dates, units, adherence, phone, status words), `packages/app/src/lib/phone.ts`, `packages/app/src/lib/unit-prefs.ts`, `packages/app/src/lib/goal-pace.ts` and `pace-control.ts` (the pace formatter), plus a one-time exception to change only direction props in the 15 files listed in F2, `eslint.config.mjs` (the direction-prop rule), the `fonts` block of `packages/ui/src/tamagui.config.ts` (after F1 merges) and the web `@font-face` rules in `packages/ui/src/fonts/` |
| F3                    | `packages/ui/src/glass/**` (new), `packages/platform/src/blur*` and `packages/platform/src/reduce-transparency*` (new)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| F4                    | `packages/ui/src/motion/**` (new), `packages/ui/src/components/fade-in.tsx`, `stagger-item.tsx`, `skeleton.tsx`, `gymos-toast.tsx`, `packages/platform/src/haptics*` (new), `apps/web/app/globals.css` (motion variables), `apps/mobile/app.json` (120 Hz key)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| F5                    | `packages/ui/src/components/**` except the files F2, F4 and F9 own; moves `signature-pad*.tsx` and `phone-field.tsx` from `client-onboarding`, and `packages/app/src/features/height-fields.tsx`, into the kit, updating their imports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| F5c                   | `packages/ui/src/components/status-chip.tsx`, `packages/ui/src/components/queue-row*.tsx` (and new files the React guard splits out), `packages/app/src/lib/format/status.ts`, new icon files in `packages/ui/src/icon-set/` with their export lines in `icon-set/index.ts` and `icons.ts` (O145), and their tests; plus the tests and direct callers its changes break (for example the kit tests in `apps/web` and `apps/mobile`, `task-client-line.tsx`, `badge.tsx` and the token contrast test), listed in the PR body                                                                                                                                                                                                                   |
| F5e                   | `packages/ui/src/components/queue-row*.tsx`, `packages/app/src/features/shell/app-screen.tsx`, `use-app-screen.ts` and `shell-styles.ts` (F6's files, listed path exceptions), two view-transition rules in `apps/web/app/globals.css` (F4's file, a listed path exception), new files in `packages/ui/src/motion/` with their exports, and their tests; the files its fix rounds added (the table below); plus the callers and tests its changes break, listed in the PR body                                                                                                                                                                                                                                                                |
| F6                    | `packages/app/src/features/shell/**`, `apps/mobile/app/_layout.tsx`, `apps/mobile/app/(coach)/**` layouts and the move into `(tabs)` stacks, `apps/mobile/app/(auth)/_layout.tsx`, `apps/web/app/(coach)/layout.tsx`, `apps/web/app/layout.tsx` (after F2), `apps/mobile/app.json` (after F4)                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| F7                    | `apps/api/src/routes/**`, `apps/api/src/schemas.ts`, `apps/api/tests/**`, `packages/modules/**`, `packages/contracts/**` (including the OpenAPI spec), `packages/app/src/api/**`, `apps/web/lib/prefetch-*`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| F8                    | `packages/ui/src/illustrations/**` (new), `apps/web/public/**` images, `apps/web/app/icon.png`, `apps/mobile/assets/icon.png`, its four icon files in `packages/ui/src/icon-set/` with their export lines (O145), and `apps/web/proxy.ts` with `apps/web/lib/proxy-matcher.test.ts` (O147)                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| F9                    | `packages/ui/src/components/weight-chart*`, `weave-line.tsx`, `gradient-ring.tsx`, `dual-rings.tsx`, `packages/app/src/features/charts/**`, `packages/app/src/features/client-detail/client-weight-journey-chart.tsx`, `packages/ui/src/components/macro-bar.tsx` (new)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Q0                    | `scripts/perf/**` and `scripts/visual/**` (new), the move of `docs/revamp/reference/android-kit/` into `scripts/perf/android/`, the "Reproduce" section of `reference/perf-baseline.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| F10                   | `packages/app/src/features/client-shell/**` (new), `packages/app/src/features/client-detail/client-hub-header.tsx`, `client-hub-more-menu.tsx`, `client-hub-menu-row.tsx`, `client-hub-tabs.ts`, `apps/web/app/(coach)/clients/[clientId]/layout.tsx` and its sheet slots (new), the native client stack layout, and the `progress`, `profile`, `journey` and `history` route files on web and native until it merges (then S05 owns Progress and S04 owns Profile); `packages/app/src/features/client-detail/index.tsx` until it merges (then S04)                                                                                                                                                                                           |
| L1 (after Q5)         | The art inside `packages/ui/src/illustrations/**` and `apps/web/public/auth/**`; F8's exports stay as they are                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| S-tasks               | Their own `packages/app/src/features/<feature>/**` plus their thin route files in `apps/web/app/**` and `apps/mobile/app/**`, listed per screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**Today's step: added paths and path exceptions** (2026-12-03 and 2026-12-04). "Shell" is `packages/app/src/features/shell/`, and "kit" is `packages/ui/src/components/`. The two kit test files are `apps/web/components/kit-f5e.test.tsx` and `apps/mobile/src/__tests__/kit-f5e.test.tsx`; the kit's tests live there because `packages/ui`'s test run takes only `*.test.ts`.

| PR          | State  | Paths                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F5e, #254   | merged | Added in its fix rounds. Kit: `row-group.tsx`, `row-group.native.tsx` and `row-group-parts.tsx` with their export line in `packages/ui/src/index.ts`; `row-styles.tsx`, `use-queue-row-fade.ts`; and as path exceptions `card.tsx` with the new `card-shadow.ts` (the iOS card shadow), `alert-banner.tsx`, `empty-state.tsx` and `status-chip.tsx`. Icons: `WifiOff.tsx` and `CircleCheck.tsx` in `packages/ui/src/icon-set/` with their export lines. Shell: `pinned-sticky-header.ts` and `.native.ts`, `shell-layout.ts`, `shell-top-bar.tsx`, `platform-files.test.ts`. The two kit test files and `apps/mobile/src/__tests__/kit-f5a.test.tsx` |
| #264        | merged | `.github/workflows/ci.yml`: the lint step's Node heap (#262)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| #266        | merged | Shell: `app-screen.tsx`, `use-app-screen.ts`, `shell-styles.ts`. The two kit test files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| #270        | merged | Shell: `app-screen.tsx`, `use-app-screen.ts`, `shell-styles.ts`, `shell-top-bar.tsx`, `shell-tab-bar.tsx`, `shell-sidebar.tsx`, `palette-search-field.tsx`. Kit: `skeleton.tsx` (F4's file), `segments.tsx`, `queue-row.tsx`, `use-queue-row-layout.ts`, `kit-button.tsx`, `empty-state.tsx`, `alert-banner.tsx`. The two kit test files                                                                                                                                                                                                                                                                                                             |
| #271        | merged | Shell: `use-nav-transition.ts`. A new test, `apps/web/components/shell-route-replay.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| F7.11, #275 | merged | `packages/modules/src/identity/principal.ts` and its test; `apps/api/src/routes/me.ts`, `apps/api/src/app.ts` (the `me` shape only) and `apps/api/tests/me-org-name.test.ts`; `packages/contracts/src/types.ts`; shell: `shell-sidebar.tsx` and the new `use-org-name.ts`; `apps/web/components/shell-org-name.test.tsx`                                                                                                                                                                                                                                                                                                                             |
| #278        | merged | Shell: `app-screen.tsx`, `shell-sidebar.tsx`, `shell-styles.ts`, `shell-top-bar.tsx`. Kit: `queue-row.tsx`, `segments.tsx`, `filter-chip.tsx`, `avatar-color.ts`, `kit-logic.test.ts`. The two kit test files                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| #282        | merged | Shell: `palette-search-field.tsx`, `shell-bell.tsx`, `shell-sidebar.tsx`. Kit: `list-row.tsx`, `segments.tsx` and the new `use-segment-raise.ts`. The two kit test files                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| #293 (O162) | merged | S07's folder, ahead of S07: `packages/app/src/features/check-in/index.tsx`, the new `use-check-in-done.ts` and `.native.ts` with their test, and `apps/mobile/src/__tests__/check-in-done.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| #294        | merged | Shell: `palette-search-field.tsx`. `apps/web/components/kit-f5e.test.tsx`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| S02, #252   | merged | Beyond S02's own paths: `apps/web/components/today-s02.test.tsx` (test only: `packages/app`'s tests run with no DOM); `apps/mobile/src/__tests__/shell-native-chrome.test.tsx` (its native tests); `apps/mobile/app/(coach)/(today)/_layout.tsx`, for the large title's band only                                                                                                                                                                                                                                                                                                                                                                    |
| #280        | merged | The new folder `apps/mobile/src/navigation-theme/`, `use-tab-bar-colors.ts` included, imported directly (O166); `apps/mobile/app/_layout.tsx`, for the import and the status bar style; `apps/mobile/app/(coach)/_layout.tsx`, for the tab tint only; `packages/platform/src/theme-mode-hooks/use-theme-preference.native.ts`; `apps/mobile/src/__tests__/root-layout-guards.test.tsx`, for its mocks; `apps/mobile/src/__tests__/theme-mode.test.tsx` and `coach-tabs-tint.test.tsx`; `apps/web/components/kit-f5e.test.tsx`, for two assertions                                                                                                    |
| #307        | merged | The header's Close (O169): `packages/app/src/features/shell/task-close-button.tsx`; the new pair `packages/app/src/lib/use-back-to-origin.ts` and `.native.ts` with its test; `packages/app/src/features/check-in/use-check-in-done.native.ts`, to share the hook; `apps/mobile/src/__tests__/task-close-from-today.test.tsx`; `apps/mobile/src/__tests__/shell-native-chrome.test.tsx`, for one mock                                                                                                                                                                                                                                                |

**Kit lane:** after F5 merges, a screen that needs a new or changed shared component files a kit request with the parent. The parent either builds it in a short `feature/kit-<name>` PR that merges before the screen, or approves the screen keeping a local component inside its feature folder until a later kit PR promotes it. Screens never edit `packages/ui` directly.

**Contracts lane:** API, module or contract changes go through F7, or a follow-up `feature/data-<name>` PR, owned by the parent. Screens consume the merged contract and never edit it.

**CODEOWNERS:** any PR touching `packages/core`, `packages/ai` or `infra/` needs the owner's review before the parent merges it.

**Shared config files:** `package.json` files, `pnpm-lock.yaml`, `apps/mobile/app.json`, and the barrels `packages/ui/src/index.ts` and `packages/platform/src/index.ts`. Any task may add its own entries there, and only its own: a dependency it installs or removes, one `app.json` key, its exports. The parent merges such PRs one at a time, and the next one rebases (lockfiles are regenerated, not hand-merged). This is the one exception to "no two parallel tasks share a file".

**Dependencies:** each task's "Install" line lists the only packages it may add. For this run the owner allows them through the guard exception in rulings O5: each install asks for confirmation. Any other dependency stops the builder.

## 7. Gates

1. **Spec gate.** The task has a section here with owned paths and done conditions.
2. **Mock gate** (visual tasks). The builder delivers a mock before screen code:
   - Light and dark.
   - 1440 and 390 px on web, plus iOS native chrome.
   - Tablet in portrait and landscape (rulings O8).
   - Real states: populated with overdue-heavy data, empty, loading, error.
   - One image per state, theme and width.
   - Real content behind the glass top bar and tab bar in at least one frame per width.
   - A short "how it moves" strip naming the approved motion primitives (rulings O74).

   A designer agent on Fable draws each screen's prototype in the Glass Deck language, following the approved Today screen; no separate critique or review pass runs before the owner sees it ([`agents.md`](agents.md) §4, O186, which replaces that part of O139). The mock's note carries a data check (O151) and a shell check: a screen mock may not change a shell measurement (bars, tab bar, sidebar, gutters) without listing it as a choice (O160).

   The owner approves. Mocks reach the owner as HTML prototypes he reviews himself, with no reviewer agent first (O186, which replaces that part of O29).

3. **Review gate.** A fresh reviewer reports clean against the spec, `AGENTS.md`, the global done conditions (§8) and the task's own. Findings are fixed, not argued, unless the reviewer is wrong with evidence. A review of a kit or screen PR opens the mock's frames and CSS, not only its notes.
4. **CI gate.** All required checks green. Lighthouse and device runs are recorded in the PR but are not CI gates.
5. **Merge.** The parent merges with a merge commit in dependency order. CODEOWNERS paths wait for the owner, and a mock PR merges only on the owner's explicit approval (rulings O29). A screen PR merges only on the owner's approval of the built screen's screenshots, every approved state, phone and desktop, light and dark, beside its mock (O149). A mock-conformance pass comes before those screenshots go to him ([`agents.md`](agents.md), Matching the mock).

## 8. Global definition of done (every task)

- Meets every done condition in its own section.
- A test that fails before the change; `pnpm lint`, `pnpm typecheck`, `pnpm test` (scoped; full workspace when contracts or shared types change), `pnpm format:check`, `pnpm --filter @gymos/web build`, and `npx expo export --platform ios` when mobile or shared UI changes. Until U1 merges, `next build` refuses to run under an agent (`SecurityFatalError` on 16.4.3), so Phase 1 tasks take the web build result from CI.
- Screenshots in the PR body for every changed state (web 1440 and 390, iOS, iPad in portrait and landscape; light and dark), linked by `raw.githubusercontent.com` URLs from the `screenshots` branch. Web screenshots are at true size, 390 × 844 and 1440 × 1000, with the mock's own data, and a screen's are mock-and-build pairs with a diff ([`agents.md`](agents.md), Matching the mock). Suspended by O304 (2026-12-10) until the owner writes "revert extensive pictures": one Playwright run on desktop and phone and a reasonable number of pictures.
- Accessibility:
  - WCAG 2.2 AA contrast from tokens.
  - 44 pt targets.
  - Labelled controls; web accessibility labels reach the DOM as `aria-*`.
  - Visible focus.
  - Colour is never the only signal.
  - Reduced motion and Reduce Transparency honoured.
- RTL-ready: logical properties only (`marginStart`, `paddingEnd`); directional icons mirror.
- Loading, empty and error states, with no infinite spinner.
- Performance budget for the touched screen held (§9).
- `docs/specs/` updated when behaviour changes; README checked and updated when setup, scripts or scope change.
- PR body names the task id, the spec section, the ADR and the evidence.

## 9. Performance budgets (from the baseline)

| Metric                                 | Baseline (2026-11-23)                       | Budget                                 |
| -------------------------------------- | ------------------------------------------- | -------------------------------------- |
| Phone LCP, cold (Lighthouse mobile)    | 3.5–7.1 s                                   | ≤ 2.5 s                                |
| Phone TBT, cold                        | 110–590 ms                                  | ≤ 200 ms                               |
| Roster DOM at 170 clients              | 5,795                                       | ≤ 1,200 at any roster size             |
| Roster longest task (4× CPU)           | 534 ms cold (Lighthouse); 972 ms signed-in  | ≤ 200 ms at 500 clients, signed-in     |
| Web JS (uncompressed, shared)          | about 1.5 MB                                | ≤ 1.0 MB                               |
| iOS JS bundle                          | 6.5 MB (7.0 MB Hermes; 9.3 MB after SDK 58) | ≤ 5.0 MB                               |
| Android cold start (TotalTime, median) | not measured                                | ≤ 1.5 s on the Google Pixel 6 (O2/O11) |
| Android janky frames scrolling roster  | not measured                                | ≤ 5%                                   |

## 10. Task index

| Id      | Task                                | Spec                                                                                      | Depends on                                  | Mock                             |
| ------- | ----------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------- |
| U1      | Next.js 16.4.6                      | [10-upgrades.md#u1](10-upgrades.md#u1-nextjs-1646)                                        | docs                                        | no                               |
| U2      | Patch and minor bumps               | [10-upgrades.md#u2](10-upgrades.md#u2-patch-and-minor-bumps)                              | U1                                          | no                               |
| U3      | Expo SDK 58                         | [10-upgrades.md#u3](10-upgrades.md#u3-expo-sdk-58)                                        | U2                                          | no                               |
| U4      | Tamagui 3.3 and icons               | [10-upgrades.md#u4](10-upgrades.md#u4-tamagui-33-and-a-project-icon-set)                  | U3, B1–B6                                   | no                               |
| B1–B6   | Truth and shell fixes               | [15-fixes.md](15-fixes.md)                                                                | docs                                        | no (bug fixes keep today's look) |
| F1      | Tokens, themes, runtime tenant      | [20-foundation.md#f1](20-foundation.md#f1-tokens-themes-and-runtime-tenant-theming)       | U4                                          | token sheet                      |
| F1p     | Brand reads that fail               | [20-foundation.md#f1p](20-foundation.md#f1p-brand-reads-that-fail)                        | F1r, F1c; after F6 (O131)                   | none                             |
| F2      | Type, RTL, formatters               | [20-foundation.md#f2](20-foundation.md#f2-typography-rtl-readiness-and-formatters)        | F1                                          | type sheet                       |
| F3      | Glass                               | [20-foundation.md#f3](20-foundation.md#f3-glass-chrome)                                   | F1                                          | yes                              |
| F4      | Motion, haptics, feedback           | [20-foundation.md#f4](20-foundation.md#f4-motion-package-haptics-and-feedback-primitives) | F1                                          | motion demo                      |
| F5      | Component kit                       | [20-foundation.md#f5](20-foundation.md#f5-component-kit)                                  | F2, F3, F4                                  | kit sheet                        |
| F5c     | Kit additions for Today and Clients | [20-foundation.md#f5c](20-foundation.md#f5c-kit-additions-for-today-and-clients)          | F5; after F8 in Phase 1's lane (O144)       | Today's mock (O142)              |
| F5e     | Today's kit and shell gaps          | [20-foundation.md#f5e](20-foundation.md#f5e-todays-kit-and-shell-gaps)                    | F5c; after F7.10 in Phase 1's lane (O153)   | Today's mock (O142)              |
| F6      | Navigation shells                   | [20-foundation.md#f6](20-foundation.md#f6-navigation-shells)                              | F5, F7.1, F7.2                              | yes                              |
| F7      | Data lane (F7.1–F7.9)               | [20-foundation.md#f7](20-foundation.md#f7-data-lane)                                      | U2                                          | no                               |
| F8      | Illustrations and images            | [20-foundation.md#f8](20-foundation.md#f8-illustrations-and-images)                       | F1                                          | yes                              |
| F9      | Charts                              | [20-foundation.md#f9](20-foundation.md#f9-charts)                                         | F2, F4                                      | yes                              |
| F10     | Client shell                        | [20-foundation.md#f10](20-foundation.md#f10-client-shell)                                 | F6, F7.3                                    | yes                              |
| S01–S12 | Screens                             | [`screens/`](screens/README.md)                                                           | F6 or F10, plus listed F7, F8 and F9 slices | yes                              |
| Q0      | Measurement harness in the repo     | [40-qa.md#q0](40-qa.md#q0-measurement-harness-in-the-repo)                                | docs (runs in Phase 1)                      | no                               |
| Q1–Q5   | QA and release                      | [40-qa.md](40-qa.md)                                                                      | all screens                                 | no                               |
| L1      | Illustration redraw                 | [40-qa.md#l1](40-qa.md#l1-illustration-redraw-after-q5)                                   | Q5                                          | yes (the owner approves the set) |

Every audit bug and native problem has exactly one owning task in [`30-bug-map.md`](30-bug-map.md).
