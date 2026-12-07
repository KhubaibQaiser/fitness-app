import { describe, expect, it } from 'vitest';
import { authDocRows } from '../auth/auth-doc.test-util';
import {
  HANDOFF,
  handoffBackAt,
  handoffCalledOff,
  handoffDataLate,
  handoffLanding,
  handoffTodayDraws,
  handoffTodayInert,
  handoffTodayLine,
  handoffWait,
} from './handoff-spec';

describe('the hand-off clock is the doc’s table (auth design.md 7.9)', () => {
  const rows = authDocRows('### 7.9 The hand-off into Today', "Sign-in's title");
  const row = (ms: number) => {
    const hit = rows.find((r) => r[0] === `${ms} ms`);
    if (hit?.[1] === undefined) throw new Error(`auth doc 7.9: no row at ${ms} ms`);
    return hit[1];
  };
  it('has the doc’s six rows and no other', () => {
    expect(rows.slice(1).map((r) => r[0])).toEqual([
      '0 ms',
      '120 ms',
      '160 ms',
      '200 ms',
      '412 ms',
      '880 ms',
    ]);
  });
  it('0 ms: z-index, the two 140 ms fades, the light and the veil', () => {
    const text = row(0);
    expect(text).toContain(`z-index ${HANDOFF.zIndex}`);
    expect(text).toContain(`The auth layer fades out (${HANDOFF.authFadeMs} ms`);
    expect(text).toContain(`the form fades out of the panel (${HANDOFF.formFadeMs} ms \`linear\`)`);
    expect(text).toContain(`stage light comes up (${HANDOFF.lightMs} ms \`linear\`)`);
    expect(text).toContain(`veil returns to 260 px (${HANDOFF.veilMs} ms)`);
  });
  it('120 ms: the chrome and the face', () => {
    const text = row(HANDOFF.chrome.at);
    expect(HANDOFF.face.at).toBe(HANDOFF.chrome.at);
    expect(text).toContain(`fade in (${HANDOFF.chrome.ms} ms`);
    expect(text).toContain(`fades into the panel (${HANDOFF.face.ms} ms`);
  });
  it('160 ms the tokens, 200 ms the chart', () => {
    expect(row(HANDOFF.tokensAt)).toContain('The tokens rise');
    expect(row(HANDOFF.chartAt)).toContain('chart wipes in');
  });
  it('412 ms the card two back, 482 ms the card one back', () => {
    const text = row(HANDOFF.backAt[2]);
    expect(text).toContain('The card two back rises');
    expect(text).toContain(`the card one back follows at ${HANDOFF.backAt[1]} ms`);
    expect(handoffBackAt(2)).toBe(412);
    expect(handoffBackAt(1)).toBe(482);
    expect(handoffBackAt(0)).toBeNull();
    expect(handoffBackAt(3)).toBeNull();
  });
  it('880 ms: the real card takes over', () => {
    expect(row(HANDOFF.landAt)).toContain('The real card is shown in the same box');
  });
  it('the face has its whole fade before the landing when the deck is dealt by `dataBy`', () => {
    expect(HANDOFF.dataBy + HANDOFF.face.ms).toBeLessThanOrEqual(HANDOFF.landAt);
  });
});

describe('the landing rule (O200)', () => {
  it('lands as the real card when it is there, as the skeleton when not, and fades with no card', () => {
    expect(handoffLanding('card')).toBe('card');
    expect(handoffLanding('waiting')).toBe('skeleton');
    expect(handoffLanding('none')).toBe('fade');
  });
  it('data after 600 ms is late; at 600 ms it is not', () => {
    expect(handoffDataLate(600)).toBe(false);
    expect(handoffDataLate(601)).toBe(true);
  });
  it('a part that is late starts at once, never before its time', () => {
    expect(handoffWait(120, 0)).toBe(120);
    expect(handoffWait(120, 50)).toBe(70);
    expect(handoffWait(120, 300)).toBe(0);
  });
});

describe('a hand-off that is called off or interrupted (fix round 1, item 1)', () => {
  it('the route change hung or failed: the hint is cleared, so the form opens again on sign in', () => {
    expect(handoffCalledOff({ session: false, onPublic: true })).toBe('reopen');
  });
  it('a 401 sent the coach to sign in mid-move: the same, whichever route shows at that moment', () => {
    expect(handoffCalledOff({ session: false, onPublic: false })).toBe('reopen');
  });
  it('Back to an auth route during the move, the session on: on to Today', () => {
    expect(handoffCalledOff({ session: true, onPublic: true })).toBe('home');
  });
  it('on Today’s route with the session on there is nothing to do', () => {
    expect(handoffCalledOff({ session: true, onPublic: false })).toBe('none');
  });
});

describe('Today under the auth layer (fix round 1, item 3; fix round 2, H3 and H7)', () => {
  it('is inert for as long as a hand-off is open, and at no other time', () => {
    expect(handoffTodayInert('pending')).toBe(true);
    expect(handoffTodayInert('arriving')).toBe(true);
    expect(handoffTodayInert('flying')).toBe(true);
    expect(handoffTodayInert('idle')).toBe(false);
  });
  it('draws during the hold only under reduced motion, so the cut finds its entrance over (7.10)', () => {
    expect(handoffTodayDraws('pending', false)).toBe(false);
    expect(handoffTodayDraws('pending', true)).toBe(true);
    for (const phase of ['idle', 'arriving', 'flying'] as const)
      expect(handoffTodayDraws(phase, false)).toBe(true);
  });
  it('says Today’s line with the real count', () => {
    expect(handoffTodayLine(8)).toBe('Today. 8 clients need you.');
    expect(handoffTodayLine(1)).toBe('Today. 1 client needs you.');
  });
});
