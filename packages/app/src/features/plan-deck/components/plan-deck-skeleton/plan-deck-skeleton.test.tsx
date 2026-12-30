import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { PlanDeckView } from '../../plan-deck-view';

type Box = { className?: string; children?: ReactNode } & Record<string, unknown>;
vi.mock('tamagui', () => ({
  Text: ({
    render: Tag = 'span',
    className,
    children,
  }: {
    render?: 'span' | 'p' | 'dt' | 'dd' | 'h1';
    className?: string;
    children?: ReactNode;
  }) => <Tag className={className}>{children}</Tag>,
  View: ({ className, children }: Box) => <section className={className}>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({
  GdIcon: () => <i />,
  GD_BEZIER: new Proxy({}, { get: () => [0, 0, 1, 1] }),
  GD_MS: new Proxy({}, { get: () => 100 }),
  cssBezier: () => 'linear',
  gdFontFace: () => ({ fontFamily: 'f' }),
  gdSpringCurve: () => ({ points: [0, 1] }),
}));

const { PlanDeckHead } = await import('../plan-deck-head/plan-deck-head');
const { PlanDeckSkeletonHead } = await import('./plan-deck-skeleton');
const { planDeckWebCss } = await import('../../plan-deck-web-css');

const view: PlanDeckView = {
  heading: 'Plan',
  chip: { tone: 'live', label: 'Live' },
  version: null,
  kcal: '2000',
  liveEnergy: null,
  barName: 'bar',
  macros: [
    { id: 'protein', kcal: 1, grams: 1 },
    { id: 'carbs', kcal: 0, grams: 0 },
    { id: 'fat', kcal: 0, grams: 0 },
  ],
  fibreG: 1,
  line: { warn: false, text: 'Draft' },
  light: 'clear',
  safety: null,
  refused: null,
  meals: [],
  versions: [],
  keptOut: [],
};

/** The wrapper classes a head draws at its top level, in order. */
const blocks = (html: string) =>
  [...html.matchAll(/<(?:section|p) class="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((c) => /^(pl-h|metric|mbar|sk-key|mac|pl-w)$/.test(c ?? ''));

describe("the head's loading skeleton matches the loaded head (owner ruling O410, design 6)", () => {
  it("draws a draft head's wrappers in its order: name and status, energy, bar, key, line", () => {
    const loaded = blocks(renderToStaticMarkup(<PlanDeckHead v={view} />)).map((c) =>
      c === 'mac' ? 'sk-key' : c,
    );
    expect(loaded).toEqual(['pl-h', 'metric', 'mbar', 'sk-key', 'pl-w']);
    const skeleton = blocks(renderToStaticMarkup(<PlanDeckSkeletonHead n={0} />));
    expect(skeleton).toEqual(['pl-h', 'metric', 'mbar', 'sk-key', 'pl-w']);
  });

  it('adds up to the loaded head: 246 px at 390 and 214 px at 1440', () => {
    const css = planDeckWebCss();
    const desk = css.slice(css.indexOf('@media (min-width:1024px)'));
    const num = (src: string, re: RegExp) => {
      const m = re.exec(src);
      if (m?.[1] === undefined) throw new Error(`css rule missing: ${re}`);
      return Number(m[1]);
    };
    // Wrapper margins are the head's own rules; block heights are the skeleton's.
    const mt = (sel: string) => num(css, new RegExp(`\\.gd-pl ${sel}\\{[^}]*margin-top:(\\d+)px`));
    const h = (src: string, sel: string, prop = 'height') =>
      num(src, new RegExp(`\\.gd-pl \\.${sel}\\{[^}]*${prop}:(\\d+)px`));
    const total = (src: string, keyLines: number) =>
      mt('\\.pl-h') +
      Math.max(h(src, 'sk-n'), 32) +
      mt('\\.metric') +
      h(src, 'sk-num') +
      mt('\\.mbar') +
      h(css, 'mbar') +
      mt('\\.sk-key') +
      keyLines * h(css, 'sk-key i') +
      (keyLines - 1) * 4 +
      mt('\\.pl-w') +
      h(src, 'sk-act');
    expect(total(css, 2)).toBe(246);
    expect(total(desk, 1)).toBe(214);
  });
});
