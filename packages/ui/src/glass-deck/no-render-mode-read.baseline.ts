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
  'packages/ui/src/motion/demo/motion-demo.tsx': 1,
  'packages/ui/src/motion/demo/use-motion-demo.ts': 1,
};

/** The size of the list above. Lower it with every entry you lower; the test fails until they agree. */
export const BASELINE_TOTAL = { files: 2, reads: 2 };
