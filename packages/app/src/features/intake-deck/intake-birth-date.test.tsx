import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { IntakeStepClient } from './components/intake-step-body/components/intake-step-client';
import { useIntakeScreen } from './use-intake-screen';
import { useIntakeVisit } from './use-intake-visit';

vi.mock('@gymos/ui', () => ({
  DateField: ({ opensOn }: { opensOn?: string }) => <time>{opensOn ?? 'today'}</time>,
  calendarDateYearsAgo: (years: number) => `${String(years)} years ago`,
  todayCalendarDate: () => 'today',
}));
vi.mock('../../components/use-in-browser', () => ({ useInBrowser: () => true }));
vi.mock('../../glass-deck/gd-segmented/gd-segmented', () => ({ GdSegmented: () => null }));
vi.mock('../../glass-deck/gd-well-section/gd-well-section', () => ({
  GdWellSection: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('./components/intake-banners', () => ({ IntakeBanners: () => null }));
vi.mock('./components/intake-field', () => ({ IntakeField: () => null }));
vi.mock('./components/intake-field-error', () => ({ IntakeFieldError: () => null }));
vi.mock('./components/intake-icon', () => ({ IntakeIcon: () => null }));
vi.mock('./intake-pick', () => ({ choiceTarget: () => null, pickOption: () => undefined }));
vi.mock('./use-intake-screen', () => ({
  useIntakeScreen: () => ({
    errors: {},
    safety: [],
    target: () => () => undefined,
    values: { dob: '' },
  }),
}));
vi.mock('./use-intake-visit', () => ({ useIntakeVisit: () => null }));

const Step = () => <IntakeStepClient m={useIntakeScreen(useIntakeVisit())} />;

it('opens the empty date of birth 30 years back (O531)', () => {
  expect(renderToStaticMarkup(<Step />)).toContain('<time>30 years ago</time>');
});
