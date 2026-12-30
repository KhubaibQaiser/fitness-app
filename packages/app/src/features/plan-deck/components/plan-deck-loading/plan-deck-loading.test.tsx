import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlanDeckScreen } from '../../plan-deck-screen';
import { PlanDeckLoading } from './plan-deck-loading';

type Box = { className?: string; children?: ReactNode; style?: object } & Record<string, unknown>;
vi.mock('tamagui', () => ({
  View: ({ className, children, style, ref: _ref, ...rest }: Box) => (
    <section className={className} style={style} {...rest}>
      {children}
    </section>
  ),
  Text: ({ children }: Box) => <span>{children}</span>,
}));
vi.mock('@gymos/ui', () => ({ GdIcon: ({ name }: { name: string }) => <i data-icon={name} /> }));
vi.mock('@gymos/platform', () => ({
  GlassDeckSurface: ({ className, children }: Box) => (
    <aside className={className}>{children}</aside>
  ),
}));
vi.mock('../plan-deck-ground/plan-deck-ground', () => ({
  PlanDeckGround: ({ children }: Box) => <main>{children}</main>,
}));
vi.mock('../plan-deck-head/plan-deck-head', () => ({}));
vi.mock('../plan-deck-meal/plan-deck-meal', () => ({}));
vi.mock('../plan-deck-name-field', () => ({ PlanDeckNameField: () => null }));
vi.mock('../plan-deck-note', () => ({ PlanDeckNote: () => <p>note</p> }));
vi.mock('../plan-deck-reason-field', () => ({}));
vi.mock('../plan-deck-side/plan-deck-side', () => ({}));
vi.mock('../plan-deck-stage-line', () => ({}));
vi.mock('../plan-deck-menu/plan-deck-menu', () => ({ PlanDeckMenu: () => null }));
vi.mock('../plan-deck-rename-sheet', () => ({ PlanDeckRenameSheet: () => null }));
vi.mock('../plan-deck-add-sheet/plan-deck-add-sheet', () => ({ PlanDeckAddSheet: () => null }));
vi.mock('../plan-deck-review-sheet/plan-deck-review-sheet', () => ({
  PlanDeckReviewSheet: () => null,
}));
vi.mock('../plan-deck-version-sheet/plan-deck-version-sheet', () => ({
  PlanDeckVersionSheet: () => null,
}));
vi.mock('../plan-deck-stamp', () => ({ PlanDeckStamp: () => null }));
vi.mock('../plan-deck-reason-sheet/plan-deck-reason-sheet', () => ({
  PlanDeckReasonSheet: () => null,
}));
vi.mock('../plan-deck-confirm/plan-deck-confirm', () => ({ PlanDeckConfirm: () => null }));
vi.mock('../plan-deck-save-bar', () => ({ PlanDeckSaveBar: () => null }));
vi.mock('../plan-deck-leave-sheet', () => ({ PlanDeckLeaveSheet: () => null }));
vi.mock('../plan-deck-option-sheet/plan-deck-option-sheet', () => ({
  PlanDeckOptionSheet: () => null,
}));

const model = vi.hoisted(() => ({ kind: 'loading' }));
vi.mock('../../use-plan-deck', () => ({
  usePlanDeck: () => ({
    state: { kind: model.kind },
    view: null,
    name: null,
    safety: null,
    arrival: `${model.kind}:`,
    reduced: false,
    stuck: false,
    say: { text: '', n: 0 },
    busy: true,
    planName: { value: '', set: () => undefined },
    onGenerate: () => undefined,
    refs: { scroller: { current: null }, review: { current: null } },
    bar: null,
    leaving: {},
    save: { asked: {}, onAct: () => undefined, onDiscard: () => undefined },
    more: {
      rows: [],
      open: false,
      show: () => undefined,
      close: () => undefined,
      onRow: () => undefined,
    },
    draft: { rename: {}, discard: {} },
    meals: { open: false },
    sheet: { shown: null, open: false, close: () => undefined },
    adding: { choice: {}, remove: {} },
    snacks: { remove: {} },
    edit: {},
    onBack: () => undefined,
    stage: 0,
  }),
}));

const pane = (h: string) =>
  h.slice(h.indexOf('<aside class="pane">')).split('<section class="sr"')[0] ?? '';
// The inert Back is the one difference allowed: the static shell has no client to go back to.
const sameBoxes = (h: string) =>
  pane(h)
    .replace(' disabled=""', '')
    .replace(/<\/aside>(<\/main>)?$/, '</aside>');

describe("the route's loading.tsx and the screen's loading render keep the same boxes (ADR-0028 W4, PR 440)", () => {
  const shell = renderToStaticMarkup(<PlanDeckLoading />);
  model.kind = 'loading';
  const screen = renderToStaticMarkup(<PlanDeckScreen clientId="c1" />);

  it('draw the same pane, strip row, .pg grid and skeleton blocks, so the swap moves nothing', () => {
    expect(sameBoxes(shell)).toBe(sameBoxes(screen));
  });
  it('hold the busy "Meal plan" region, the strip with Back only, and the skeletons inside .pg', () => {
    expect(shell).toContain('role="article"');
    expect(shell).toContain('aria-label="Meal plan"');
    expect(shell).toContain('aria-busy="true"');
    expect(shell).toMatch(/class="strip"/);
    expect(shell.match(/<button/g)).toHaveLength(1);
    expect(shell).toMatch(/class="pg"><section class="skel in hd"/);
    expect(shell).toContain('class="skel r-main"');
    expect(shell).toContain('style="--n:0"');
    expect(shell).toContain('style="--n:1"');
  });
  it('never rise: the entrance plays once, on the loaded plan', () => {
    expect(shell).not.toContain('rise');
    expect(screen).not.toContain('rise');
    model.kind = 'none';
    expect(renderToStaticMarkup(<PlanDeckScreen clientId="c1" />)).toContain('class="pg rise"');
    model.kind = 'loading';
  });
});
