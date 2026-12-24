import { expect, test } from '@playwright/test';

const nowS = () => Math.floor(Date.now() / 1000);
const ID = '00000000-0000-7000-8000-000000000001';
const TARGETS = { kcal: 2100, proteinG: 150, carbsG: 210, fatG: 70, fiberG: 30 };
const GOAL = {
  id: 'g1',
  preset: 'LOSE',
  rate: 'STANDARD',
  startDate: '2026-10-01',
  startWeightKg: 88,
  targetWeightKg: 78,
  targetDate: null,
  expectedWeeklyDeltaKg: -0.5,
  targetKcal: null,
  initialTargets: null,
  tdeeEstimate: null,
  checkinWeekday: 1,
  status: 'ACTIVE',
};
const ANSWERS: Record<string, unknown> = {
  '/v1/me': {
    userId: 'coach-a',
    name: 'Coach',
    email: null,
    orgName: 'Org',
    locale: 'en-PK',
    unitPref: 'metric',
    unitPrefs: {},
    defaultCountry: 'PK',
    currencyPref: 'PKR',
    roles: ['coach'],
  },
  [`/v1/clients/${ID}`]: {
    client: {
      id: ID,
      name: 'Demo client 4',
      sex: 'F',
      dob: null,
      phone: null,
      email: null,
      heightCm: 165,
      activityLevel: 1.55,
      medicalFlags: null,
      intake: { signedAt: '2026-10-01', signaturePngBase64: 'iVBOR' },
      status: 'active',
      createdAt: '2026-10-01',
    },
    goal: GOAL,
    latestWeightKg: 83.1,
    goalProgressPct: 49,
    dietaryProfile: null,
    plans: [
      {
        id: 'p1',
        version: 3,
        title: null,
        status: 'PUBLISHED',
        targets: TARGETS,
        publishedAt: '2026-11-10T09:00:00Z',
      },
    ],
    recentCheckIns: [],
  },
  [`/v1/clients/${ID}/progress`]: { today: '2026-12-10', goal: GOAL, events: [] },
  [`/v1/clients/${ID}/vitals`]: { items: [] },
};

test('Enter on the client page opens the calendar and saves only after the coach confirms (O503, O519)', async ({
  page,
  baseURL,
}) => {
  const writes: string[] = [];
  await page
    .context()
    .addCookies([
      { name: 'gymos_hint', value: `${nowS() + 900}.${nowS() + 86_400}`, url: baseURL ?? '' },
    ]);
  await page.route('**/v1/**', (r) => {
    const { pathname } = new URL(r.request().url());
    if (r.request().method() === 'PATCH') writes.push(pathname);
    const json = ANSWERS[pathname];
    return json === undefined
      ? r.fulfill({ status: 404, json: { error: 'not in this test' } })
      : r.fulfill({ json });
  });
  await page.goto(`/clients/${ID}`);
  await expect(page.getByRole('button', { name: 'Add date of birth' })).toBeVisible();
  const back = page.getByRole('button', { name: 'Back to clients' });
  await expect(back).toBeFocused();
  await back.blur();
  await page.keyboard.press('Enter');
  const calendar = page.getByRole('dialog', { name: 'Choose date of birth' });
  await expect(calendar).toBeVisible();
  await calendar.locator('.days button:not([aria-disabled])').first().click();
  const question = page.getByRole('alertdialog');
  await expect(question).toContainText(/Born .+, age \d+/);
  expect(writes).toHaveLength(0);
  await question.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => writes.length).toBeGreaterThan(0);
  expect(writes).toHaveLength(1);
});
