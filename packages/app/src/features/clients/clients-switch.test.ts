import { afterEach, describe, expect, it } from 'vitest';
import {
  clientsClosingNow,
  clientsClosingSet,
  clientsOpeningSet,
  clientsOpeningTake,
  clientsRowBox,
  clientsRowBoxSet,
  clientsSwitchLand,
  clientsSwitchNow,
  clientsSwitchSet,
  clientsSwitchSettle,
  clientsSwitchSubscribe,
} from './clients-switch';

afterEach(() => clientsSwitchSet(null));

describe('the in-place switch store', () => {
  it('a page clears the switch only when it is the one the switch goes to', () => {
    clientsSwitchSet({ from: 'a', to: 'c' });
    clientsSwitchLand('b');
    expect(clientsSwitchNow()).toEqual({ from: 'a', to: 'c' });
    clientsSwitchLand('c');
    expect(clientsSwitchNow()).toBeNull();
  });
  it('a closed page (no open client) leaves no switch behind', () => {
    clientsSwitchSet({ from: 'a', to: 'b' });
    clientsSwitchSettle(null, null);
    expect(clientsSwitchNow()).toBeNull();
  });
  it('another client opening without the switch landing drops it', () => {
    clientsSwitchSet({ from: 'a', to: 'b' });
    clientsSwitchSettle('d', null);
    expect(clientsSwitchNow()).toBeNull();
  });
  it('a landing page keeps a switch that is still pending to another client', () => {
    clientsSwitchSet({ from: 'a', to: 'c' });
    clientsSwitchSettle('b', 'c');
    expect(clientsSwitchNow()).toEqual({ from: 'a', to: 'c' });
  });
});

describe('the closing page (desktop: "No client selected" fades back in with it)', () => {
  it('says which page is closing and tells the listeners', () => {
    let heard = 0;
    const stop = clientsSwitchSubscribe(() => (heard += 1));
    clientsClosingSet('c1');
    expect(clientsClosingNow()).toBe('c1');
    clientsClosingSet(null);
    expect(clientsClosingNow()).toBeNull();
    expect(heard).toBe(2);
    stop();
  });
});

describe('the phone open move (owner 2026-12-11: the row grows straight into the page)', () => {
  it('the list says which client it opened, once: a reload of the page does not fly in', () => {
    clientsOpeningSet('c1');
    expect(clientsOpeningTake('c2')).toBe(false);
    expect(clientsOpeningTake('c1')).toBe(true);
    expect(clientsOpeningTake('c1')).toBe(false);
  });
  it("the page asks the mounted list for a row's box, and gets none once the list is gone", () => {
    const box = { x: 16, y: 200, width: 358, height: 72 };
    const stop = clientsRowBoxSet((id) => (id === 'c1' ? box : null));
    expect(clientsRowBox('c1')).toEqual(box);
    expect(clientsRowBox('c2')).toBeNull();
    stop();
    expect(clientsRowBox('c1')).toBeNull();
  });
});
