import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UnitPrefs } from '@gymos/core/units';
import { buildOnboardingPreview } from './onboarding-preview';
import { INITIAL_DRAFT, type OnboardingDraft } from './onboarding-types';
import { StepSign } from './step-sign';

vi.mock('@gymos/ui', () => {
  const Box = ({ children }: { children?: ReactNode }) => <>{children}</>;
  return {
    AlertBanner: Box,
    AlertTriangle: () => null,
    Body: Box,
    Card: Box,
    Muted: Box,
    SectionTitle: Box,
    SignaturePad: () => <canvas />,
    StaggerItem: Box,
    Text: Box,
    XStack: Box,
    YStack: Box,
  };
});
vi.mock('../client-journey/client-journey-map', () => ({ ClientJourneyMap: () => null }));
vi.mock('./goal-energy-summary', () => ({ GoalEnergySummary: () => null }));
vi.mock('./onboarding-goal-summary', () => ({ OnboardingGoalSummary: () => null }));
vi.mock('./signature-surface', () => ({ SignatureSurface: () => null }));
vi.mock('./use-focus-on-error', () => ({ useFocusOnError: () => () => undefined }));

const PREFS: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };
const DRAFT: OnboardingDraft = {
  ...INITIAL_DRAFT,
  name: 'Test Client',
  sex: 'F',
  dob: '1994-03-12',
  heightCm: '165',
  weightKg: '78',
  targetWeightKg: '68',
};

const html = (draft: OnboardingDraft) =>
  renderToStaticMarkup(
    <StepSign
      draft={draft}
      errors={{}}
      prefs={PREFS}
      preview={buildOnboardingPreview(draft, PREFS, undefined)}
      onPatch={() => undefined}
      onClearError={() => undefined}
    />,
  );

describe('what the client reads before signing', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-20T09:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the pregnancy answer before the pad, with and without a date of birth', () => {
    for (const dob of [DRAFT.dob, '']) {
      const page = html({ ...DRAFT, dob });
      expect(page).toContain('Not pregnant');
      expect(page.indexOf('Not pregnant')).toBeLessThan(page.indexOf('<canvas'));
      expect(html({ ...DRAFT, dob, pregnant: true })).toContain('Pregnant');
      expect(html({ ...DRAFT, dob, sex: 'M' })).not.toMatch(/pregnant/i);
    }
  });

  it('gives an age only when there is a date of birth', () => {
    expect(html(DRAFT)).toContain('32 years');
    expect(html({ ...DRAFT, dob: '' })).toContain('Female · age not given');
  });
});
