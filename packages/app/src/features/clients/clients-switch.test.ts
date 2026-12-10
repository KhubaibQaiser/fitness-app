import { afterEach, describe, expect, it } from 'vitest';
import {
  clientsSwitchLand,
  clientsSwitchNow,
  clientsSwitchSet,
  clientsSwitchSettle,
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
