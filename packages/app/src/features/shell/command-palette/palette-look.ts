import { cssBezier, GD_BEZIER, GD_MS } from '@gymos/ui';

export const PALETTE_LOOK = {
  zIndex: 1000,
  top: 96,
  width: 640,
  maxWidth: '92%',
  radius: 28,
  padding: 8,
  field: { height: 56, padX: 16, gap: 10 },
  well: { radius: 20, padding: 4, maxHeight: 440 },
  heading: { padTop: 8, padX: 12, padBottom: 4 },
  row: { height: 48, padStart: 10, padEnd: 16, gap: 12, radius: 16, mark: 28 },
  message: { padding: 12 },
  retry: { minHeight: 44, marginStart: 4, padX: 8, radius: 12 },
  waiting: { rows: 3, barWidth: 160, barHeight: 12, afterMs: 150 },
} as const;

export const PALETTE_MOTION = {
  waits: 'translateY(-8px) scale(.98)',
  outMs: 180,
} as const;

export const paletteOutMs = (reduced: boolean): number => (reduced ? GD_MS.reduced : GD_MS.move);

export const paletteFade = (reduced: boolean): string =>
  reduced ? `opacity ${GD_MS.reduced}ms linear` : `opacity ${GD_MS.move}ms ease`;

export const paletteMove = (shown: boolean, reduced: boolean) => {
  const out = `${PALETTE_MOTION.outMs}ms`;
  return {
    opacity: shown ? 1 : 0,
    transform: shown || reduced ? 'none' : PALETTE_MOTION.waits,
    transition: reduced
      ? paletteFade(true)
      : shown
        ? `transform ${GD_MS.card}ms ${cssBezier(GD_BEZIER.card)}, ${paletteFade(false)}`
        : `transform ${out} ${cssBezier(GD_BEZIER.scriptIn)}, opacity ${out} ease`,
  };
};
