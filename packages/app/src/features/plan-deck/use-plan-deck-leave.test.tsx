// @vitest-environment jsdom
import { act, createRef, useImperativeHandle } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gdDockHeld } from '../../glass-deck/gd-dock/gd-dock-hold';
import { usePlanDeckLeave, type PlanDeckLeaveModel } from './use-plan-deck-leave';

const session = vi.hoisted(() => ({ signedOut: false }));
vi.mock('../shell/session-presence', () => ({ hasSignedOutHere: () => session.signedOut }));

const observed = createRef<PlanDeckLeaveModel>();
const current = () => {
  if (observed.current === null) throw new Error('Leave guard did not mount');
  return observed.current;
};
const forget = vi.fn();
const go = vi.fn();
const Probe = (props: Parameters<typeof usePlanDeckLeave>[0]) => {
  const model = usePlanDeckLeave(props);
  useImperativeHandle(observed, () => model, [model]);
  return null;
};

let root: Root;
const draw = (count: number, isSaving = false, isKept = false) =>
  act(() =>
    root.render(<Probe count={count} isSaving={isSaving} isKept={isKept} forget={forget} />),
  );

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  session.signedOut = false;
  forget.mockClear();
  go.mockClear();
  root = createRoot(document.createElement('section'));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('leaving Plan Deck with unsaved changes', () => {
  it.each([false, true])('confirms before using the dock when the edits are kept: %s', (isKept) => {
    draw(2, false, isKept);
    act(() => {
      expect(gdDockHeld(go)).toBe(true);
    });
    expect(current().open).toBe(true);
    expect(current().words.act).toBe(isKept ? 'Leave' : 'Discard changes');
    expect(go).not.toHaveBeenCalled();

    act(() => current().keep());
    expect(current().open).toBe(false);
    expect(go).not.toHaveBeenCalled();

    act(() => {
      expect(gdDockHeld(go)).toBe(true);
    });
    act(() => current().act());
    expect(go).toHaveBeenCalledOnce();
    expect(forget).toHaveBeenCalledTimes(isKept ? 0 : 1);
    expect(current().open).toBe(false);
  });

  it.each([0, 1])(
    'releases a queued exit only after a save leaves zero changes: %s',
    (remaining) => {
      draw(1, true);
      act(() => {
        expect(gdDockHeld(go)).toBe(true);
      });
      expect(go).not.toHaveBeenCalled();
      expect(current().open).toBe(false);

      draw(remaining);
      expect(go).toHaveBeenCalledTimes(remaining === 0 ? 1 : 0);
      draw(0);
      expect(go).toHaveBeenCalledTimes(remaining === 0 ? 1 : 0);
      expect(gdDockHeld(go)).toBe(false);
    },
  );

  it('blocks unloading while signed in and releases both guards when the screen leaves', () => {
    draw(1);
    const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(false);
    session.signedOut = true;
    expect(unload()).toBe(true);

    act(() => root.render(null));
    session.signedOut = false;
    expect(unload()).toBe(true);
    expect(gdDockHeld(go)).toBe(false);
    expect(go).not.toHaveBeenCalled();
  });
});
