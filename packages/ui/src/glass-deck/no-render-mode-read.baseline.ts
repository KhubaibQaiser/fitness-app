/**
 * TEMPORARY. Every web file that still reads the theme mode while drawing, with its number of reads, measured
 * on main a535cb5e. Keys are repo-root paths. The guard fails when a file not listed here (or in the allowlist)
 * reads the mode, when a listed file reads it more often, and when it reads it less often (so lower the number
 * in the same PR that converts it). Delete an entry when its file reaches zero.
 *
 * THIS LIST MUST REACH ZERO BEFORE ADR-0028 DECISION 5.4: the provider reads `<html>` in its first render only
 * once no web file still reads the mode in JavaScript, and a late-hydrating Suspense boundary exposes every
 * entry below until then.
 */
export const BASELINE: Readonly<Record<string, number>> = {
  'packages/app/src/features/auth/auth-frame.tsx': 1,
  'packages/app/src/features/auth/auth-skeleton.tsx': 1,
  'packages/app/src/features/auth/auth-web-css.ts': 1,
  'packages/app/src/features/auth/use-auth-look.ts': 2,
  'packages/app/src/features/auth/use-auth-theme-toggle.ts': 1,
  'packages/app/src/features/charts/progress-ring.tsx': 1,
  'packages/app/src/features/inbox/inbox-end.tsx': 1,
  'packages/app/src/features/inbox/inbox-group-label.tsx': 1,
  'packages/app/src/features/inbox/inbox-head.tsx': 1,
  'packages/app/src/features/inbox/inbox-lens.tsx': 2,
  'packages/app/src/features/inbox/inbox-mark-all.tsx': 1,
  'packages/app/src/features/inbox/inbox-mark.tsx': 1,
  'packages/app/src/features/inbox/inbox-row-content.tsx': 1,
  'packages/app/src/features/inbox/inbox-row.tsx': 1,
  'packages/app/src/features/inbox/inbox-seat.tsx': 2,
  'packages/app/src/features/inbox/inbox-waiting-row.tsx': 2,
  'packages/app/src/features/inbox/inbox-web-css.ts': 2,
  'packages/app/src/features/inbox/use-inbox-screen.ts': 1,
  'packages/app/src/features/not-found/not-found-web-css.ts': 1,
  'packages/app/src/features/not-found/use-not-found-screen.ts': 2,
  'packages/app/src/features/shell/use-app-screen.ts': 1,
  'packages/app/src/features/today-deck/today-card.tsx': 1,
  'packages/app/src/features/today-deck/today-desktop.tsx': 1,
  'packages/app/src/features/today-deck/today-phone.tsx': 1,
  'packages/app/src/features/today-deck/today-stage-light.tsx': 2,
  'packages/app/src/features/today-deck/today-stage.tsx': 1,
  'packages/app/src/features/today-deck/today-tokens.tsx': 2,
  'packages/app/src/features/today-deck/today-turn-button.tsx': 1,
  'packages/app/src/features/today-deck/use-today-card.ts': 4,
  'packages/app/src/features/today-deck/use-today-handoff-face.ts': 2,
  'packages/app/src/features/today-deck/use-today-screen.ts': 1,
  'packages/app/src/features/today-deck/use-today-wells.ts': 2,
  'packages/platform/src/blur-look.ts': 3,
  'packages/platform/src/blur-surface.tsx': 1,
  'packages/ui/src/components/danger-button.tsx': 1,
  'packages/ui/src/components/gradient-ring.tsx': 1,
  'packages/ui/src/components/use-avatar-colors.ts': 1,
  'packages/ui/src/components/use-overlay-shadow.ts': 1,
  'packages/ui/src/components/use-segment-raise.ts': 1,
  'packages/ui/src/components/use-sheet-glass.ts': 3,
  'packages/ui/src/components/use-signature-canvas.ts': 1,
  'packages/ui/src/components/use-signature-colours.ts': 1,
  'packages/ui/src/components/use-state-layer.ts': 1,
  'packages/ui/src/components/weave-line.tsx': 1,
  'packages/ui/src/components/weight-chart.tsx': 1,
  'packages/ui/src/motion/demo/use-motion-demo.ts': 1,
};
