import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AppState, View, type AppStateStatus } from 'react-native';
import { TamaguiProvider } from 'tamagui';
import { dismissToasts, stayToast, tamaguiConfig, toast, ToastHost } from '@gymos/ui';

const Plain = ({ children }: { children?: React.ReactNode }) => <View>{children}</View>;

const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

const isShown = (words: string) =>
  screen.queryAllByTestId('gymos-toast').some((el) => within(el).queryByText(words) !== null);

const at = (pageY: number) => ({ nativeEvent: { pageY } });

const appState = (first: AppStateStatus = 'active') => {
  Object.defineProperty(AppState, 'currentState', { value: first, configurable: true });
  const listeners = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  });
  return {
    turn: (state: AppStateStatus) =>
      act(async () => {
        for (const listener of listeners) listener(state);
        await Promise.resolve();
      }),
  };
};

const open = () =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <ToastHost surface={Plain} />
    </TamaguiProvider>,
  );

const noState = AppState.currentState;

describe('a toast on the phone (shared 9.59)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(async () => {
    await act(() => dismissToasts());
    await pass(1000);
    jest.useRealTimers();
    jest.restoreAllMocks();
    Object.defineProperty(AppState, 'currentState', { value: noState, configurable: true });
  });

  it('leaves by itself, and lets a third one in', async () => {
    await open();
    await act(() => {
      toast('One');
      toast('Two');
      toast('Three');
    });
    expect(isShown('Three')).toBe(false);
    await pass(3900);
    expect(isShown('One')).toBe(true);
    await pass(600);
    expect(isShown('Three')).toBe(true);
    await pass(1500);
    expect(isShown('One')).toBe(false);
    await pass(3500);
    expect(isShown('Three')).toBe(false);
  });

  it('stays until the coach acts, and tells its owner when it is closed (shared 9.61)', async () => {
    await open();
    const onPress = jest.fn();
    const onLeave = jest.fn();
    const stay = (label: string, isBusy: boolean) =>
      act(() =>
        stayToast({
          id: 'save',
          kind: 'error',
          message: 'Could not save.',
          button: { label, isBusy, onPress },
          onLeave,
        }),
      );
    await stay('Try again', false);
    await pass(60_000);
    expect(isShown('Could not save.')).toBe(true);
    await fireEvent.press(screen.getByText('Try again'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(isShown('Could not save.')).toBe(true);
    await stay('Trying…', true);
    await fireEvent.press(screen.getByText('Trying…'));
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText('Close'));
    await pass(500);
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(isShown('Could not save.')).toBe(false);
  });

  it('waits under a finger and goes on with the time that was left', async () => {
    await open();
    await act(() => {
      toast('Held', { label: 'Undo', onPress: () => undefined });
    });
    await pass(5900);
    await fireEvent(screen.getByTestId('gymos-toast'), 'touchStart', at(700));
    await pass(3000);
    expect(isShown('Held')).toBe(true);
    await fireEvent(screen.getByTestId('gymos-toast'), 'touchEnd');
    await pass(500);
    expect(isShown('Held')).toBe(false);
  });

  it('starts its time again when a drag springs back', async () => {
    await open();
    await act(() => {
      toast('Dragged');
    });
    await pass(3900);
    const card = screen.getByTestId('gymos-toast');
    await fireEvent(card, 'touchStart', at(700));
    await fireEvent(card, 'touchMove', at(730));
    await fireEvent(card, 'touchMove', at(702));
    await fireEvent(card, 'touchEnd', at(702));
    await pass(3900);
    expect(isShown('Dragged')).toBe(true);
    await pass(500);
    expect(isShown('Dragged')).toBe(false);
  });

  it.each(['background', 'inactive'] as const)(
    'keeps its time while the app is %s',
    async (away) => {
      const { turn } = appState();
      await open();
      await act(() => {
        toast('While you were away');
      });
      await pass(3000);
      await turn(away);
      await pass(9000);
      expect(isShown('While you were away')).toBe(true);
      await turn('active');
      await pass(900);
      expect(isShown('While you were away')).toBe(true);
      await pass(600);
      expect(isShown('While you were away')).toBe(false);
    },
  );

  it('does not start its time when it arrives while the app is away', async () => {
    const { turn } = appState('background');
    await open();
    await act(() => {
      toast('Late');
    });
    await pass(9000);
    expect(isShown('Late')).toBe(true);
    await turn('active');
    await pass(4500);
    expect(isShown('Late')).toBe(false);
  });

  it('says a saved toast in the one polite region, and a failure by its own role', async () => {
    await open();
    const region = screen.getByTestId('gymos-toast-live');
    expect(region.props['aria-live']).toBe('polite');
    await act(() => {
      toast.success('Sara Ahmed added');
      toast.error('Not saved');
    });
    expect(within(region).getByText('Sara Ahmed added')).toBeTruthy();
    expect(within(region).queryByText('Not saved')).toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.queryAllByRole('status')).toHaveLength(0);
    const polite = screen.container.queryAll((el) => el.props['aria-live'] === 'polite');
    expect(polite).toHaveLength(1);
  });
});
