import { render } from '@testing-library/react-native';
import { TodayNativeScreen } from '@gymos/app/features/today-deck/today-native-screen.native';

/**
 * Native S1 (O409): the coach shell mounts the one dock, sky and glass provider; Today draws none of its own,
 * so the dock enters once and never stands twice (build log, PR 8: the old bar and Today's dock for a frame).
 */

const mockDock = jest.fn((_props: object) => null);
const mockSky = jest.fn(() => null);
const mockProvider = jest.fn(() => null);
jest.mock('@gymos/app/glass-deck/gd-dock/gd-dock', () => ({ GdDock: (p: object) => mockDock(p) }));
jest.mock('@gymos/ui', () => ({ GlassDeckSky: () => mockSky() }));
jest.mock('@gymos/platform', () => ({
  GlassProvider: () => mockProvider(),
  GlassTarget: () => mockProvider(),
}));
jest.mock('@gymos/app/features/today-deck/use-today-screen.native', () => ({
  useTodayScreen: () => ({}),
}));
jest.mock('@gymos/app/features/today-deck/use-sky-focus.native', () => ({
  useSkyFocus: () => undefined,
}));
jest.mock('@gymos/app/features/today-deck/components/today-phone/today-phone.native', () => ({
  TodayPhone: () => null,
}));

it('Today mounts no dock, sky or glass provider of its own', async () => {
  await render(<TodayNativeScreen />);
  expect(mockDock).not.toHaveBeenCalled();
  expect(mockSky).not.toHaveBeenCalled();
  expect(mockProvider).not.toHaveBeenCalled();
});
