import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IntakeDeck } from './intake-deck';

vi.mock('tamagui', () => ({
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  View: ({ children }: { children?: ReactNode }) => <section>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({
  GD_GLASS_STYLE_HREF: 'glass',
  GlassDeckSky: () => null,
  glassDeckWebCss: () => '',
}));
vi.mock('../../glass-deck/gd-empty-note/gd-empty-note', () => ({
  GdEmptyNote: ({ title, action }: { title: string; action: { label: string } }) => (
    <aside data-note="">{`${title} ${action.label}`}</aside>
  ),
}));
vi.mock('../../glass-deck/gd-form-panel/gd-form-panel', () => ({
  GdFormPanel: ({ children }: { children: ReactNode }) => (
    <article data-panel="">{children}</article>
  ),
}));
vi.mock('../../glass-deck/gd-screen-scroll/gd-screen-scroll', () => ({
  GdScreenScroll: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('../../glass-deck/gd-well-section/gd-well-section', () => ({
  GdWellSection: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('./components/intake-bar', () => ({ IntakeBar: () => <footer /> }));
vi.mock('./components/intake-close-dialog/intake-close-dialog', () => ({
  IntakeCloseDialog: () => null,
}));
vi.mock('./components/intake-head', () => ({ IntakeHead: () => <header /> }));
vi.mock('./components/intake-resumed-note', () => ({ IntakeResumedNote: () => null }));
vi.mock('./components/intake-icon', () => ({ IntakeIcon: () => null }));
vi.mock('./components/intake-step-body/intake-step-body', () => ({ IntakeStepBody: () => null }));
vi.mock('./components/intake-step-body/components/intake-step-client', () => ({
  IntakeStepClient: () => null,
}));
vi.mock('./components/intake-step-body/components/intake-step-control', () => ({
  IntakeStepControl: () => null,
}));
vi.mock('./components/intake-step-body/components/intake-step-goal', () => ({
  IntakeStepGoal: () => null,
}));
vi.mock('./components/intake-step-body/components/intake-step-review', () => ({
  IntakeStepReview: () => null,
}));
vi.mock('./intake-web-css', () => ({ INTAKE_STYLE_HREF: 'intake', intakeWebCss: () => '' }));
vi.mock('./components/intake-working-pane', () => ({ IntakeWorkingPane: () => null }));
vi.mock('./components/intake-food-sheet', () => ({
  IntakeFoodSheet: () => <aside data-food-sheet="" />,
}));
const page = vi.hoisted(() => ({ failed: false }));
vi.mock('./use-intake-screen', () => ({
  useIntakeScreen: () => ({
    failed: page.failed,
    failure: { title: 'Could not load this draft', line: 'Check your connection.' },
    step: 4,
    preferred: [],
    preferredIds: new Set(),
    values: { dietary: [] },
    creation: { summary: null, failure: null, isSigned: false },
  }),
}));

const html = () =>
  renderToStaticMarkup(
    <IntakeDeck
      visit={{
        coachId: null,
        resumeId: null,
        isWaiting: false,
        refused: null,
        onSaved: () => undefined,
        onHold: () => undefined,
        onEnding: () => undefined,
        onLeft: () => undefined,
      }}
    />,
  );

describe('a page that cannot load (design 6, O552)', () => {
  afterEach(() => {
    page.failed = false;
  });

  it('shows the note with no form panel and no bar, and keeps the head', () => {
    page.failed = true;
    const h = html();
    expect(h).toContain('Could not load this draft Try again');
    expect(h).toContain('<header>');
    expect(h).not.toContain('data-panel');
    expect(h).not.toContain('<footer>');
    expect(h).not.toContain('Step 4 of 5');
  });

  it('shows no note while the page works', () => {
    expect(html()).not.toContain('data-note');
    expect(html()).toContain('Step 4 of 5');
  });
});

describe('the food search sheet (design 5.22)', () => {
  it('renders at the screen root, outside the glass form panel', () => {
    const h = html();
    const [panel] = /<article data-panel="">.*<\/article>/.exec(h) ?? [''];
    expect(panel).toContain('Add a food');
    expect(panel).not.toContain('data-food-sheet');
    expect(h).toContain('data-food-sheet');
  });
});
