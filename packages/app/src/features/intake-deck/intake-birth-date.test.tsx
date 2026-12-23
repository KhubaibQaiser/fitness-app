import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { IntakeScreen } from './intake-screen';

vi.mock('tamagui', () => ({
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  View: ({ children }: { children?: ReactNode }) => <section>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({
  DateField: ({ opensOn }: { opensOn?: string }) => <time>{opensOn ?? 'today'}</time>,
  calendarDateYearsAgo: (years: number) => `${String(years)} years ago`,
  todayCalendarDate: () => 'today',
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
vi.mock('./intake-head', () => ({ IntakeHead: () => null }));
vi.mock('./intake-icon', () => ({ IntakeIcon: () => null }));
vi.mock('./intake-step-body', () => ({ IntakeStepBody: () => null }));
vi.mock('./intake-step-control', () => ({ IntakeStepControl: () => null }));
vi.mock('./intake-step-goal', () => ({ IntakeStepGoal: () => null }));
vi.mock('./intake-step-review', () => ({ IntakeStepReview: () => null }));
vi.mock('./intake-web-css', () => ({ INTAKE_STYLE_HREF: 'intake', intakeWebCss: () => '' }));
vi.mock('./intake-working-pane', () => ({ IntakeWorkingPane: () => null }));
vi.mock('./intake-food-sheet', () => ({ IntakeFoodSheet: () => <aside data-food-sheet="" /> }));
vi.mock('../../components/use-in-browser', () => ({ useInBrowser: () => true }));
vi.mock('../../glass-deck/gd-segmented', () => ({ GdSegmented: () => null }));
vi.mock('./intake-field', () => ({ IntakeField: () => null }));
vi.mock('./intake-field-error', () => ({ IntakeFieldError: () => null }));
vi.mock('./use-intake-screen', () => ({
  useIntakeScreen: () => ({
    step: 1,
    preferred: [],
    preferredIds: new Set(),
    errors: {},
    target: () => () => undefined,
    values: { dietary: [], dob: '' },
  }),
}));

it('opens the empty date of birth 30 years back (O531)', () => {
  expect(renderToStaticMarkup(<IntakeScreen />)).toContain('<time>30 years ago</time>');
});
