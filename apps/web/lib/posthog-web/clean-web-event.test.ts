import { describe, expect, it } from 'vitest';
import { cleanWebEvent } from './clean-web-event';

const ID = '01a2a408-fb28-709e-a4cb-e02dca5c0557';
const PAGE = `https://app.example/clients/${ID}/plan?q=Zubaida%20Testwala`;
const technical = {
  token: 'phc_made_up_for_tests',
  distinct_id: 'made-up-random-id',
  $process_person_profile: false,
  $browser: 'Chrome',
  $browser_version: 149,
  $os: 'Mac OS X',
  $os_version: '10.15',
};
const timestamp = new Date('2026-12-25T10:00:00Z');
const thrown = {
  uuid: 'u1',
  event: '$exception',
  timestamp,
  $set_once: { $initial_current_url: PAGE },
  properties: {
    ...technical,
    $current_url: PAGE,
    $pathname: `/clients/${ID}/plan`,
    $referrer: PAGE,
    $session_id: 's1',
    $set: { name: 'Zubaida Testwala' },
    $exception_list: [
      {
        type: 'TypeError',
        value: 'Zubaida Testwala zubaida@example.com +92 300 0000000',
        stacktrace: {
          frames: [{ platform: 'web:javascript', filename: PAGE, function: 'f', lineno: 1 }],
        },
      },
    ],
  },
};

describe('a browser report before it leaves', () => {
  it('keeps nothing that names a person', () => {
    const cleaned = cleanWebEvent(thrown, `/clients/${ID}/plan`);
    expect(cleaned).toEqual({
      uuid: 'u1',
      event: '$exception',
      timestamp,
      properties: {
        ...technical,
        $geoip_disable: true,
        route: '/clients/:id/plan',
        $exception_list: [
          {
            type: 'TypeError',
            value: 'TypeError',
            stacktrace: {
              type: 'raw',
              frames: [{ platform: 'web:javascript', function: 'f', lineno: 1, filename: 'page' }],
            },
          },
        ],
      },
    });
    expect(JSON.stringify(cleaned)).not.toMatch(/Zubaida|zubaida|300 0000000/);
    expect(JSON.stringify(cleaned)).not.toContain(ID);
  });

  it('drops every other event and a null event', () => {
    for (const event of ['$pageview', '$autocapture', '$identify', 'meal_plan_published'])
      expect(cleanWebEvent({ ...thrown, event }, '/')).toBeNull();
    expect(cleanWebEvent(null, '/')).toBeNull();
  });
});
