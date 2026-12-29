import { expect, test, type Locator } from '@playwright/test';
import answers from './fixtures/client-with-plan.json' with { type: 'json' };

const CLIENT = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const DETAIL = answers[`/v1/clients/${CLIENT}`];
const CHECK_IN = {
  id: '01a2a408-fb3e-7e21-bc7b-39d929460927',
  clientId: CLIENT,
  goalId: DETAIL.goal.id,
  scheduledFor: '2026-12-23',
  completedAt: '2026-12-23T08:00:00Z',
  vitalsId: null,
  adherenceRating: 5,
  coachNotes: null,
  engineOutput: {
    type: 'ADJUST_TARGETS',
    confidence: 0.8,
    reasons: [],
    actualWeeklyDeltaKg: -0.05,
    expectedWeeklyDeltaKg: -0.26,
    deltaKcalPerDay: -148,
    newTargets: { kcal: 2396, proteinG: 186, fatG: 72, carbsG: 251, fiberG: 34 },
  },
  status: 'COMPLETED',
  weightKg: 84.5,
};
const byPath: Record<string, unknown> = {
  ...answers,
  [`/v1/clients/${CLIENT}`]: { ...DETAIL, recentCheckIns: [CHECK_IN] },
  [`/v1/clients/${CLIENT}/check-ins`]: { items: [CHECK_IN] },
  [`/v1/check-ins/${CHECK_IN.id}`]: CHECK_IN,
};

const edges = (drawn: Locator) =>
  drawn.evaluate((e) => {
    const { left, right, top, bottom } = e.getBoundingClientRect();
    return { left, right, top, bottom };
  });

test.describe('the buttons under a check-in result', () => {
  for (const [width, stacked] of [
    [320, true],
    [375, true],
    [390, true],
    [430, true],
    [1440, false],
  ] as const) {
    test(`${stacked ? 'share both edges, one under the other' : 'stand side by side'}, at ${width}`, async ({
      page,
    }) => {
      const now = Math.floor(Date.now() / 1000);
      await page.setViewportSize({ width, height: 844 });
      await page.context().addCookies([
        {
          name: 'gymos_hint',
          value: `${now + 900}.${now + 86_400}`,
          url: 'http://127.0.0.1:3000',
        },
      ]);
      await page.route('**/v1/**', (route) => {
        const json = byPath[new URL(route.request().url()).pathname];
        return json === undefined
          ? route.fulfill({ status: 404, json: { error: 'not in this test' } })
          : route.fulfill({ json });
      });
      await page.goto(`/clients/${CLIENT}/check-ins/${CHECK_IN.id}`);
      const applyButton = page.getByRole('button', { name: /^Apply and draft plan v\d+$/ });
      const keepRing = page.getByRole('button', { name: 'Keep current plan' }).locator('> *');
      await expect(applyButton).toBeVisible();
      await expect(async () => {
        const apply = await edges(applyButton);
        const keep = await edges(keepRing);
        if (stacked) {
          expect(keep.left).toBeCloseTo(apply.left, 0);
          expect(keep.right).toBeCloseTo(apply.right, 0);
          expect(keep.top).toBeGreaterThanOrEqual(apply.bottom);
        } else {
          expect(keep.top).toBeCloseTo(apply.top, 0);
          expect(keep.bottom).toBeCloseTo(apply.bottom, 0);
          expect(keep.left).toBeGreaterThanOrEqual(apply.right);
        }
      }).toPass({ timeout: 5000 });
    });
  }
});
