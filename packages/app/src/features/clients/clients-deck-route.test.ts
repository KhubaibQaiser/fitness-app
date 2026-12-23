import { describe, expect, it } from 'vitest';
import { clientsDeckHold, clientsDeckRoute } from './clients-deck-route';

describe('the roster beside an open client page (client page design.md 3.2)', () => {
  it('is the roster on /clients, with no client open', () => {
    expect(clientsDeckRoute('/clients')).toEqual({
      deck: true,
      openId: null,
      section: 'overview',
      form: null,
    });
  });
  it('holds the open client on its page and its sections', () => {
    expect(clientsDeckRoute('/clients/c1')).toEqual({
      deck: true,
      openId: 'c1',
      section: 'overview',
      form: null,
    });
    for (const [segment, section] of [
      ['progress', 'progress'],
      ['meal-plan', 'plan'],
    ])
      expect(clientsDeckRoute(`/clients/c1/${segment}`)).toEqual({
        deck: true,
        openId: 'c1',
        section,
        form: null,
      });
  });
  it.each([
    ['vitals', 'vitals/new'],
    ['goal', 'goal/new'],
    ['dietary', 'dietary'],
  ])('keeps the client page under the %s form (S09)', (form, path) => {
    expect(clientsDeckRoute(`/clients/c1/${path}`)).toEqual({
      deck: true,
      openId: 'c1',
      section: 'overview',
      form,
    });
  });
  it('leaves the intake and the editors their whole viewport', () => {
    for (const path of [
      '/clients/new',
      '/clients/c1/check-in',
      '/clients/c1/plan',
      '/clients/c1/plan/classic',
      '/clients/c1/check-ins/k1',
      // O406: the journey and history routes are gone, not redirected.
      '/clients/c1/journey',
      '/clients/c1/history',
    ])
      expect(clientsDeckRoute(path)).toEqual({
        deck: false,
        openId: null,
        section: 'overview',
        form: null,
      });
  });
});

describe('the page held for its back move after the address left it (phone, owner 2026-12-11)', () => {
  const shown = { id: 'c1', section: 'overview' } as const;
  it("holds the page the browser's Back left, so it shrinks back to its row", () => {
    expect(clientsDeckHold(shown, null, { phone: true, closing: null })).toEqual(shown);
  });
  it('holds nothing when the page already played its back move (its back button or Escape)', () => {
    expect(clientsDeckHold(shown, null, { phone: true, closing: 'c1' })).toBeNull();
  });
  it('holds nothing on desktop, nor while a page is open, nor with no page before', () => {
    expect(clientsDeckHold(shown, null, { phone: false, closing: null })).toBeNull();
    expect(clientsDeckHold(shown, 'c2', { phone: true, closing: null })).toBeNull();
    expect(clientsDeckHold(null, null, { phone: true, closing: null })).toBeNull();
  });
});
