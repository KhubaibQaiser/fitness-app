import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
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
vi.mock('../../glass-deck/gd-empty-note', () => ({ GdEmptyNote: () => null }));
vi.mock('../../glass-deck/gd-form-panel', () => ({
  GdFormPanel: ({ children }: { children: ReactNode }) => (
    <article data-panel="">{children}</article>
  ),
}));
vi.mock('../../glass-deck/gd-screen-scroll', () => ({
  GdScreenScroll: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('../../glass-deck/gd-well-section', () => ({
  GdWellSection: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('./intake-bar', () => ({ IntakeBar: () => null }));
vi.mock('./intake-close-dialog', () => ({ IntakeCloseDialog: () => null }));
vi.mock('./intake-head', () => ({ IntakeHead: () => null }));
vi.mock('./intake-resumed-note', () => ({ IntakeResumedNote: () => null }));
vi.mock('./intake-icon', () => ({ IntakeIcon: () => null }));
vi.mock('./intake-step-body', () => ({ IntakeStepBody: () => null }));
vi.mock('./intake-step-client', () => ({ IntakeStepClient: () => null }));
vi.mock('./intake-step-control', () => ({ IntakeStepControl: () => null }));
vi.mock('./intake-step-goal', () => ({ IntakeStepGoal: () => null }));
vi.mock('./intake-step-review', () => ({ IntakeStepReview: () => null }));
vi.mock('./intake-web-css', () => ({ INTAKE_STYLE_HREF: 'intake', intakeWebCss: () => '' }));
vi.mock('./intake-working-pane', () => ({ IntakeWorkingPane: () => null }));
vi.mock('./intake-food-sheet', () => ({ IntakeFoodSheet: () => <aside data-food-sheet="" /> }));
vi.mock('./use-intake-screen', () => ({
  useIntakeScreen: () => ({
    step: 4,
    preferred: [],
    preferredIds: new Set(),
    values: { dietary: [] },
    creation: { summary: null, failure: null, isSigned: false },
  }),
}));

describe('the food search sheet (design 5.22)', () => {
  // The panel's `backdrop-filter` makes it the containing block of `position: fixed`, which boxes and clips a sheet.
  it('renders at the screen root, outside the glass form panel', () => {
    const h = renderToStaticMarkup(
      <IntakeDeck
        visit={{
          coachId: null,
          resumeId: null,
          isWaiting: false,
          isRefused: false,
          onSaved: () => undefined,
          onHold: () => undefined,
          onEnding: () => undefined,
          onLeft: () => undefined,
        }}
      />,
    );
    const [panel] = /<article data-panel="">.*<\/article>/.exec(h) ?? [''];
    expect(panel).toContain('Add a food');
    expect(panel).not.toContain('data-food-sheet');
    expect(h).toContain('data-food-sheet');
  });
});
