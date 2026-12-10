import { describe, expect, it } from 'vitest';
import { clientsDeckRoute } from './clients-deck-route';

describe('the roster beside an open client page (client page design.md 3.2)', () => {
  it('is the roster on /clients, with no client open', () => {
    expect(clientsDeckRoute('/clients')).toEqual({ deck: true, openId: null });
  });
  it('holds the open client on its page and its sections', () => {
    expect(clientsDeckRoute('/clients/c1')).toEqual({ deck: true, openId: 'c1' });
    for (const section of ['journey', 'meal-plan', 'history'])
      expect(clientsDeckRoute(`/clients/c1/${section}`)).toEqual({ deck: true, openId: 'c1' });
  });
  it('leaves the intake and the editors their whole viewport', () => {
    for (const path of [
      '/clients/new',
      '/clients/c1/goal/new',
      '/clients/c1/vitals/new',
      '/clients/c1/check-in',
      '/clients/c1/dietary',
      '/clients/c1/plan',
      '/clients/c1/check-ins/k1',
    ])
      expect(clientsDeckRoute(path)).toEqual({ deck: false, openId: null });
  });
});
