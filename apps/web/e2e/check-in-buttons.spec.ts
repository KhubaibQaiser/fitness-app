import { expect, test } from '@playwright/test';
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
      await page.emulateMedia({ reducedMotion: 'reduce' });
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
      let refuse = () => {};
      const refused = new Promise<void>((resolve) => {
        refuse = resolve;
      });
      await page.route('**/apply', async (route) => {
        await refused;
        await route.fulfill({ status: 500, json: { status: 500, code: 'INTERNAL', title: 'x' } });
      });
      const main = page.getByRole('button', {
        name: /^(Apply and draft plan v\d+|Re-solving plan…|Try again)$/,
      });
      const quiet = page.getByRole('button', { name: 'Keep current plan' });
      const row = async () => {
        const box = async (button: typeof main, drawn: string) =>
          button.evaluate((e, inside) => {
            const at = (from: Element) => {
              const { left, right, top, bottom } = from.getBoundingClientRect();
              return { left, right, top, bottom };
            };
            const label = e.querySelector('[dir=auto]');
            const ground = inside === '' ? e : e.querySelector(inside);
            if (label === null || ground === null) throw new Error('a button lost its parts');
            return { ...at(ground), label: at(label) };
          }, drawn);
        const apply = await box(main, '');
        const keep = await box(quiet, ':scope > *');
        for (const { label, ...button } of [apply, keep]) {
          expect(label.left).toBeGreaterThanOrEqual(button.left);
          expect(label.right).toBeLessThanOrEqual(button.right);
          expect(label.top).toBeGreaterThanOrEqual(button.top);
          expect(label.bottom).toBeLessThanOrEqual(button.bottom);
        }
        if (stacked) {
          expect(keep.left).toBeCloseTo(apply.left, 0);
          expect(keep.right).toBeCloseTo(apply.right, 0);
          expect(keep.top).toBeGreaterThanOrEqual(apply.bottom);
        } else {
          expect(keep.top).toBeCloseTo(apply.top, 0);
          expect(keep.bottom).toBeCloseTo(apply.bottom, 0);
          expect(keep.left).toBeGreaterThanOrEqual(apply.right);
        }
        return [apply.left, apply.right, keep.left, keep.right, keep.top - apply.top].map(
          Math.round,
        );
      };
      const settled = async (same?: number[]) => {
        let seen: number[] = [];
        await expect(async () => {
          seen = await row();
          if (same !== undefined) expect(seen).toEqual(same);
        }).toPass({ timeout: 5000 });
        return seen;
      };

      await expect(main).toHaveAccessibleName(/^Apply/);
      await page.evaluate(() => document.fonts.ready);
      const idle = await settled();
      await main.click();
      await expect(main).toHaveAccessibleName('Re-solving plan…');
      await settled(idle);
      refuse();
      await expect(main).toHaveAccessibleName('Try again');
      await settled(idle);
    });
  }
});
