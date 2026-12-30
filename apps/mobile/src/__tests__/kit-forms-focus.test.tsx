import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import { useDateField } from '../../../../packages/ui/src/components/date-field/use-date-field';
import { CURRENT_CELL, useCalendar } from '../../../../packages/ui/src/components/use-calendar';

/**
 * F5b review 2, blocker 1: the calendar's focus moves (on open and on each view change) and the date
 * field's focus return on close, with a stand-in for the browser's DOM.
 */

type Cell = { focus: jest.Mock };
const Theme = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {children}
  </TamaguiProvider>
);

describe('calendar focus', () => {
  const realElement = Object.getOwnPropertyDescriptor(globalThis, 'Element');
  const realHTMLElement = Object.getOwnPropertyDescriptor(globalThis, 'HTMLElement');
  class FakeElement {
    readonly nodeType = 1;
  }
  class FakeHTMLElement extends FakeElement {
    focus = jest.fn();
  }
  beforeAll(() => {
    Object.defineProperty(globalThis, 'Element', { value: FakeElement, configurable: true });
    Object.defineProperty(globalThis, 'HTMLElement', {
      value: FakeHTMLElement,
      configurable: true,
    });
  });
  afterAll(() => {
    for (const [name, real] of [
      ['Element', realElement],
      ['HTMLElement', realHTMLElement],
    ] as const) {
      if (real) Object.defineProperty(globalThis, name, real);
      else Reflect.deleteProperty(globalThis, name);
    }
  });

  /** A panel whose current cell is `cell`, as the browser's querySelector would return it. */
  const panel = () => {
    const cell: Cell = new FakeHTMLElement();
    const container = Object.assign(new FakeElement(), {
      querySelector: jest.fn((selector: string) =>
        selector === `[${CURRENT_CELL}]` ? cell : null,
      ),
    });
    return { cell, container };
  };

  it('moves focus to the current cell on open, after "Choose year" and after picking a year', async () => {
    const { cell, container } = panel();
    const hook = await renderHook(() => {
      const cal = useCalendar({
        value: '1991-03-14',
        today: '2026-11-23',
        min: '1906-11-23',
        max: '2026-11-22',
        onPick: jest.fn(),
      });
      // What the panel's ref holds once it renders.
      cal.containerRef.current = container as never;
      return cal;
    });
    expect(container.querySelector).toHaveBeenCalledWith(`[${CURRENT_CELL}]`);
    expect(cell.focus).toHaveBeenCalledTimes(1);
    await act(() => hook.result.current.showYears());
    expect(cell.focus).toHaveBeenCalledTimes(2);
    await act(() => hook.result.current.pickYear(1992));
    expect(hook.result.current.view).toBe('month');
    expect(cell.focus).toHaveBeenCalledTimes(3);
    // Previous and Next keep focus on themselves.
    await act(() => hook.result.current.step(-12));
    expect(cell.focus).toHaveBeenCalledTimes(3);
    // An arrow key moves the roving focus to the next day (review 3, non-blocking 1).
    await act(() => hook.result.current.onDayKeyDown({ key: 'ArrowRight' }));
    expect(cell.focus).toHaveBeenCalledTimes(4);
  });
});

describe('date field clock', () => {
  // ADR-0028 W4: the static prerender refuses a clock read during render, so today is read only once open.
  it('reads no today while closed, and today with the default range once open', async () => {
    const hook = await renderHook(
      () => useDateField({ onChange: jest.fn(), minDate: undefined, maxDate: '2026-01-31' }),
      { wrapper: Theme },
    );
    expect(hook.result.current.calendar).toBeNull();
    await act(() => hook.result.current.setOpen(true));
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(hook.result.current.calendar).toEqual(
      expect.objectContaining({ today, max: '2026-01-31' }),
    );
  });
});

describe('date field focus return', () => {
  it('returns focus to the field when the calendar closes, and not when it opens', async () => {
    const focus = jest.fn();
    const hook = await renderHook(
      () => {
        const field = useDateField({ onChange: jest.fn(), minDate: undefined, maxDate: undefined });
        field.triggerRef.current = { focus } as never;
        return field;
      },
      { wrapper: Theme },
    );
    await act(() => hook.result.current.setOpen(true));
    expect(focus).not.toHaveBeenCalled();
    await act(() => hook.result.current.setOpen(false));
    expect(focus).toHaveBeenCalledTimes(1);
    await act(() => hook.result.current.setOpen(true));
    await act(() => hook.result.current.pick('1991-03-14'));
    expect(focus).toHaveBeenCalledTimes(2);
  });
});
