import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { checkInAround } from '../../check-in-context';

vi.mock('tamagui', () => ({
  Text: ({ className, children }: { className?: string; children?: ReactNode }) => (
    <span className={className}>{children}</span>
  ),
  View: ({ className, children }: { className?: string; children?: ReactNode }) => (
    <section className={className}>{children}</section>
  ),
}));
vi.mock('@gymos/platform', () => ({
  GlassDeckSurface: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('../../check-in-chart', () => ({ checkInChart: () => null }));
vi.mock('@gymos/ui', () => ({ GdIcon: () => null, GdWeighInChart: () => null }));

const { CheckInSummary } = await import('./check-in-summary');

const model: Parameters<typeof CheckInSummary>[0]['m'] = {
  around: checkInAround(
    [
      {
        id: 'c1',
        clientId: 'client',
        goalId: 'goal',
        scheduledFor: '2026-11-30',
        completedAt: '2026-11-30T10:00:00Z',
        vitalsId: 'v1',
        adherenceRating: 4,
        coachNotes: null,
        engineOutput: null,
        status: 'COMPLETED',
        weightKg: 83.1,
      },
    ],
    null,
  ),
  desktop: true,
  goal: null,
  mode: 'form',
  open: false,
  plan: null,
  row: undefined,
  toggleOpen: vi.fn(),
  units: { weight: 'kg', length: 'cm' },
};

describe('the last check-in', () => {
  it('keeps the space before the unit inside the small text, so it cannot break there', () => {
    expect(renderToStaticMarkup(<CheckInSummary m={model} />)).toContain(
      '83.1<span class="u">\u00a0kg</span>',
    );
  });
});
