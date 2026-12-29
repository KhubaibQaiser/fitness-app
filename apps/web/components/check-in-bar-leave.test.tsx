// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCheckInBarLeave } from '../../../packages/app/src/features/check-in-deck/use-check-in-bar-leave';

const Screen = ({ formOpen }: { formOpen: boolean }) => {
  const leaving = useCheckInBarLeave(formOpen);
  return formOpen || leaving ? <div className={formOpen ? 'bar' : 'bar leave'} /> : null;
};

let root: Root;
let host: HTMLElement;
const draw = (formOpen: boolean) => act(() => root.render(<Screen formOpen={formOpen} />));
const bar = () => host.querySelector('.bar');

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  host = document.createElement('div');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe('the check-in action bar after the form closes (design 7.4)', () => {
  it('is the same bar while it drops, so the drop can play, and is gone after 180 ms', () => {
    draw(true);
    const open = bar();
    draw(false);
    expect(bar()).toBe(open);
    expect(bar()?.className).toBe('bar leave');
    act(() => {
      vi.advanceTimersByTime(180);
    });
    expect(bar()).toBeNull();
  });

  it('stays when the form opens again mid-drop', () => {
    draw(true);
    draw(false);
    draw(true);
    act(() => {
      vi.advanceTimersByTime(180);
    });
    expect(bar()?.className).toBe('bar');
  });
});
