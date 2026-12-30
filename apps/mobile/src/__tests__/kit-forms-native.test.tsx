import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import * as ReactNative from 'react-native';
import { Alert, I18nManager } from 'react-native';
import { PortalProvider } from 'tamagui';
import {
  ConfirmDialog,
  GymosModal,
  GymosSheet,
  GymosSideSheet,
  tamaguiConfig,
  TamaguiProvider,
  Text,
} from '@gymos/ui';
import { useFocusOnError } from '../../../../packages/app/src/features/client-onboarding/use-focus-on-error';
import { ConfirmActions } from '../../../../packages/ui/src/components/confirm-dialog/components/confirm-actions';
import { usePaceSlider } from '../../../../packages/ui/src/components/pace-slider/use-pace-slider';
import { useCalendar } from '../../../../packages/ui/src/components/use-calendar';

/** F5b review 1 (B2, B3, B4, B5, B10): the kit's overlays and the calendar, slider and focus hooks on native. */

const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <PortalProvider shouldAddRootHost>{children}</PortalProvider>
  </TamaguiProvider>
);

const DOB = { today: '2026-11-23', min: '1906-11-23', max: '2026-11-22' };

describe('useCalendar', () => {
  const setup = async (value = '1991-03-14') => {
    const onPick = jest.fn();
    const hook = await renderHook(() => useCalendar({ value, ...DOB, onPick }));
    return { hook, onPick };
  };

  it('switches views: year, then month, then days, keeping the picked year and month', async () => {
    const { hook } = await setup();
    await act(() => hook.result.current.showYears());
    expect(hook.result.current.view).toBe('year');
    await act(() => hook.result.current.pickYear(1960));
    expect(hook.result.current.view).toBe('month');
    expect(hook.result.current.year).toBe(1960);
    await act(() => hook.result.current.pickMonth(6));
    expect(hook.result.current.view).toBe('days');
    expect(hook.result.current.focus).toBe('1960-07-14');
  });

  it('knows when Previous and Next can move, by month and then by year', async () => {
    const { hook } = await setup('2026-10-05');
    expect(hook.result.current).toMatchObject({ canPrev: true, canNext: true });
    await act(() => hook.result.current.showMonths());
    expect(hook.result.current).toMatchObject({ canPrev: true, canNext: false });
  });

  it('never picks an unavailable day, and Enter picks the focused one', async () => {
    const { hook, onPick } = await setup('2026-11-20');
    await act(() => hook.result.current.pickDay('2026-12-01'));
    expect(onPick).not.toHaveBeenCalled();
    await act(() => hook.result.current.onDayKeyDown({ key: 'ArrowDown' }));
    expect(hook.result.current.focus).toBe('2026-11-22');
    await act(() => hook.result.current.onDayKeyDown({ key: 'Enter' }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('2026-11-22');
  });
});

describe('usePaceSlider', () => {
  // A LOSE track at TDEE 2400, shaped like buildPaceControlView's.
  const TICKS = [
    { value: 2160, label: 'Gentle' },
    { value: 1920, label: 'Standard' },
    { value: 1800, label: 'Aggressive' },
  ];
  const setup = async (value: number, extra: { min?: number; max?: number } = {}) => {
    const onChange = jest.fn();
    const onHaptic = jest.fn();
    const hook = await renderHook(() =>
      usePaceSlider({
        min: extra.min ?? 800,
        max: extra.max ?? 2400,
        value,
        onChange,
        ticks: TICKS,
        floor: 1500,
        invert: true,
        onHaptic,
      }),
    );
    return { hook, onChange, onHaptic };
  };

  it('steps 25 kcal off a named stop with the arrow keys', async () => {
    const { hook, onChange } = await setup(1920);
    await act(() => hook.result.current.handlers.onKeyDown({ key: 'ArrowRight' }));
    expect(onChange).toHaveBeenLastCalledWith(1895);
    await act(() => hook.result.current.handlers.onKeyDown({ key: 'ArrowLeft' }));
    expect(onChange).toHaveBeenLastCalledWith(1945);
  });

  it('mirrors the arrows in right to left', async () => {
    const isRTL = Object.getOwnPropertyDescriptor(I18nManager, 'isRTL');
    Object.defineProperty(I18nManager, 'isRTL', { value: true, configurable: true });
    try {
      const { hook, onChange } = await setup(1920);
      await act(() => hook.result.current.handlers.onKeyDown({ key: 'ArrowRight' }));
      expect(onChange).toHaveBeenLastCalledWith(1945);
    } finally {
      if (isRTL) Object.defineProperty(I18nManager, 'isRTL', isRTL);
    }
  });

  it('snaps a drag to a nearby stop, and stops it at the floor with the bound tick', async () => {
    const { hook, onChange, onHaptic } = await setup(2000);
    // 300 pt track from x 0: 1,920 kcal sits at t = (2400 - 1920) / 1600 = 0.3, so x = 90.
    hook.result.current.trackRef.current = {
      measureInWindow: (cb: (x: number, y: number, width: number) => void) => cb(0, 0, 300),
    };
    await act(() =>
      hook.result.current.handlers.onResponderGrant({
        nativeEvent: { pageX: 92 },
      } as ReactNative.GestureResponderEvent),
    );
    expect(onChange).toHaveBeenLastCalledWith(1920);
    await act(() =>
      hook.result.current.handlers.onResponderMove({
        nativeEvent: { pageX: 290 },
      } as ReactNative.GestureResponderEvent),
    );
    expect(onChange).toHaveBeenLastCalledWith(1500);
    expect(onHaptic).toHaveBeenLastCalledWith('bound');
  });

  it('draws the floor on a LOSE track only', async () => {
    const lose = await setup(1920);
    expect(lose.hook.result.current.floorT).toBeCloseTo((2400 - 1500) / 1600);
    const gain = await setup(2541, { min: 2310, max: 3003 });
    expect(gain.hook.result.current.floorT).toBeNull();
  });
});

describe('ConfirmDialog on phones (the system alert)', () => {
  const props = {
    title: 'Delete the draft plan for Demo client 14?',
    description: 'The draft is deleted. The published plan stays as it is.',
    confirmLabel: 'Delete draft',
  };

  it('shows the alert once per open, whatever the parent re-renders, and calls the latest handlers once', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    try {
      const first = { onConfirm: jest.fn(), onCancel: jest.fn() };
      const view = await render(<ConfirmDialog open {...props} {...first} />, {
        wrapper: Providers,
      });
      const latest = { onConfirm: jest.fn(), onCancel: jest.fn() };
      await view.rerender(<ConfirmDialog open {...props} {...latest} />);
      await view.rerender(<ConfirmDialog open {...props} {...latest} />);
      expect(alert).toHaveBeenCalledTimes(1);
      const [title, message, buttons] = alert.mock.calls[0] ?? [];
      expect([title, message]).toEqual([props.title, props.description]);
      expect(buttons?.map((b) => [b.text, b.style])).toEqual([
        ['Cancel', 'cancel'],
        ['Delete draft', 'destructive'],
      ]);
      buttons?.[1]?.onPress?.();
      expect(latest.onConfirm).toHaveBeenCalledTimes(1);
      expect(latest.onCancel).not.toHaveBeenCalled();
      expect(first.onConfirm).not.toHaveBeenCalled();
    } finally {
      alert.mockRestore();
    }
  });

  it('waits for an open, shows again after closing, and dismisses with the latest cancel handler', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    try {
      const onConfirm = jest.fn();
      const onCancel = jest.fn();
      const view = await render(
        <ConfirmDialog open={false} {...props} onConfirm={onConfirm} onCancel={onCancel} />,
        { wrapper: Providers },
      );
      expect(alert).not.toHaveBeenCalled();

      await view.rerender(
        <ConfirmDialog open {...props} onConfirm={onConfirm} onCancel={onCancel} />,
      );
      expect(alert).toHaveBeenCalledTimes(1);
      await view.rerender(
        <ConfirmDialog open={false} {...props} onConfirm={onConfirm} onCancel={onCancel} />,
      );
      expect(alert).toHaveBeenCalledTimes(1);
      await view.rerender(
        <ConfirmDialog open {...props} onConfirm={onConfirm} onCancel={onCancel} />,
      );
      expect(alert).toHaveBeenCalledTimes(2);

      const latestOnCancel = jest.fn();
      await view.rerender(
        <ConfirmDialog open {...props} onConfirm={onConfirm} onCancel={latestOnCancel} />,
      );
      expect(alert).toHaveBeenCalledTimes(2);
      const options = alert.mock.calls[1]?.[3];
      expect(options?.cancelable).toBe(true);
      options?.onDismiss?.();
      expect(latestOnCancel).toHaveBeenCalledTimes(1);
      expect(onCancel).not.toHaveBeenCalled();
      expect(onConfirm).not.toHaveBeenCalled();
    } finally {
      alert.mockRestore();
    }
  });
});

describe('ConfirmActions (the web confirm’s buttons)', () => {
  it('names each button by its label and calls only its own handler, once', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    await render(
      <ConfirmActions
        cancelLabel="Cancel"
        confirmLabel="Delete draft"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
      { wrapper: Providers },
    );
    expect(screen.queryByLabelText('Dialog Close')).toBeNull();
    await fireEvent.press(screen.getByText('Delete draft'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('sheets and the modal', () => {
  it.each([
    ['GymosSheet', GymosSheet],
    ['GymosSideSheet', GymosSideSheet],
    ['GymosModal', GymosModal],
  ] as const)(
    '%s shows its title, its content and a Close button that closes it',
    async (_n, Overlay) => {
      const onClose = jest.fn();
      await render(
        <Overlay open onClose={onClose} title="Log weight">
          <Text>Weight field</Text>
        </Overlay>,
        { wrapper: Providers },
      );
      expect(await screen.findByText('Log weight')).toBeTruthy();
      expect(screen.getByText('Weight field')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Close'));
      expect(onClose).toHaveBeenCalled();
    },
  );
});

describe('useFocusOnError on phones', () => {
  it('moves the screen reader to the pad on every Continue that leaves the error', async () => {
    const send = jest
      .spyOn(ReactNative.AccessibilityInfo, 'sendAccessibilityEvent')
      .mockImplementation(() => undefined);
    const pad = { pad: true };
    try {
      let errors: Record<string, string> = {};
      const hook = await renderHook(
        ({ e }: { e: Record<string, string> }) => useFocusOnError(e.signature, e),
        { initialProps: { e: errors } },
      );
      hook.result.current.current = pad as never;
      expect(send).not.toHaveBeenCalled();
      errors = { signature: 'Sign in the box to continue.' };
      await hook.rerender({ e: errors });
      errors = { signature: 'Sign in the box to continue.' };
      await hook.rerender({ e: errors });
      expect(send).toHaveBeenCalledTimes(2);
      expect(send).toHaveBeenLastCalledWith(pad, 'focus');
    } finally {
      send.mockRestore();
    }
  });
});
