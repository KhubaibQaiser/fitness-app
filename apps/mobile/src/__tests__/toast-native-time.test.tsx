import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';
import { TamaguiProvider } from 'tamagui';
import { dismissToasts, tamaguiConfig, toast, ToastHost } from '@gymos/ui';

const Plain = ({ children }: { children?: React.ReactNode }) => <View>{children}</View>;

const pass = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

const open = () =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <ToastHost surface={Plain} />
    </TamaguiProvider>,
  );

describe('a toast on the phone (shared 9.59)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(async () => {
    await act(() => dismissToasts());
    await pass(1000);
    jest.useRealTimers();
  });

  it('leaves by itself, and lets a third one in', async () => {
    await open();
    await act(() => {
      toast('One');
      toast('Two');
      toast('Three');
    });
    expect(screen.queryByText('Three')).toBeNull();
    await pass(3900);
    expect(screen.getByText('One')).toBeTruthy();
    await pass(600);
    expect(screen.getByText('Three')).toBeTruthy();
    await pass(1500);
    expect(screen.queryByText('One')).toBeNull();
    await pass(3500);
    expect(screen.queryByText('Three')).toBeNull();
  });

  it('waits under a finger and goes on with the time that was left', async () => {
    await open();
    await act(() => {
      toast('Held', { label: 'Undo', onPress: () => undefined });
    });
    await pass(5900);
    await fireEvent(screen.getByTestId('gymos-toast'), 'touchStart');
    await pass(3000);
    expect(screen.getByText('Held')).toBeTruthy();
    await fireEvent(screen.getByTestId('gymos-toast'), 'touchEnd');
    await pass(500);
    expect(screen.queryByText('Held')).toBeNull();
  });

  it('starts its time again when a drag took the touch', async () => {
    await open();
    await act(() => {
      toast('Dragged');
    });
    await pass(3900);
    await fireEvent(screen.getByTestId('gymos-toast'), 'touchStart');
    await fireEvent(screen.getByTestId('gymos-toast'), 'touchCancel');
    await pass(3900);
    expect(screen.getByText('Dragged')).toBeTruthy();
    await pass(500);
    expect(screen.queryByText('Dragged')).toBeNull();
  });
});
