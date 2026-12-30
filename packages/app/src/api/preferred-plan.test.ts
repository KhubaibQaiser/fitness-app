import { describe, expect, it } from 'vitest';
import type { PlanSummary } from '@gymos/contracts';
import { pickPreferredPlanId } from './preferred-plan';

const plan = (id: string, status: PlanSummary['status'], version = 1): PlanSummary => ({
  id,
  version,
  title: null,
  status,
  targets: { kcal: 2100, proteinG: 130, fatG: 60, carbsG: 260, fiberG: 28 },
  publishedAt: status === 'PUBLISHED' ? '2026-12-02T09:00:00.000Z' : null,
});
const review = plan('review', 'NEEDS_REVIEW');
const draft = plan('draft', 'DRAFT');
const live = plan('live', 'PUBLISHED');
const archived = plan('archived', 'ARCHIVED');
const superseded = plan('superseded', 'SUPERSEDED');

describe('the Plan version opened by default', () => {
  it('chooses one needing review ahead of a draft and a live plan', () => {
    expect(pickPreferredPlanId([live, draft, review])).toBe(review.id);
  });

  it('chooses a draft ahead of a live plan when none needs review', () => {
    expect(pickPreferredPlanId([live, draft])).toBe(draft.id);
  });

  it('chooses the live plan ahead of archived or superseded versions', () => {
    expect(pickPreferredPlanId([superseded, archived, live])).toBe(live.id);
  });

  it('keeps the supplied order when plans have equal priority', () => {
    const newerDraft = plan('newer-draft', 'DRAFT', 2);
    expect(pickPreferredPlanId([draft, newerDraft])).toBe(draft.id);
    expect(pickPreferredPlanId([newerDraft, draft])).toBe(newerDraft.id);
  });

  it('falls back to the first listed version when none has a preferred status', () => {
    expect(pickPreferredPlanId([superseded, archived])).toBe(superseded.id);
    expect(pickPreferredPlanId([archived, superseded])).toBe(archived.id);
  });

  it('has no selection for an empty list', () => {
    expect(pickPreferredPlanId([])).toBeNull();
  });
});
