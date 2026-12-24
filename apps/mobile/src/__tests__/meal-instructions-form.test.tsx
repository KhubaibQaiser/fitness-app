import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MealInstructionsScreen } from '@gymos/app/features/settings/meal-instructions';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('solito/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
  usePathname: () => '/settings/meal-planner',
}));
jest.mock('@gymos/app/lib/use-back-navigation', () => ({ useBackOr: () => jest.fn() }));

const mockGet = jest.fn<Promise<object>, []>();
const mockPut = jest.fn<Promise<object>, [string]>();
jest.mock('@gymos/contracts', () => {
  const real = jest.requireActual<{ api: { me: object } }>('@gymos/contracts');
  return {
    ...real,
    api: {
      ...real.api,
      me: {
        ...real.api.me,
        mealInstructions: { get: () => mockGet(), put: (text: string) => mockPut(text) },
      },
    },
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const saved = (version: number, plainText: string) => ({
  instructions: {
    version,
    plainText,
    richText: `<p>${plainText}</p>`,
    changed: true,
    numericClaimWarning: false,
  },
});
const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
const field = () => screen.getByLabelText('Your instructions');
const open = async () => {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
        <QueryClientProvider client={client}>
          <ScreenPath route={{ name: 'settings/meal-planner' }}>
            <MealInstructionsScreen />
          </ScreenPath>
        </QueryClientProvider>
      </TamaguiProvider>
    </SafeAreaProvider>,
  );
  await settle();
};
const type = (text: string) => fireEvent.changeText(field(), text);
const save = async () => {
  await fireEvent.press(screen.getByText('Save'));
  await settle();
};

beforeEach(() => {
  mockGet.mockReset().mockResolvedValue(saved(3, 'Warm tone.'));
  mockPut.mockReset();
});

describe('the meal naming instructions on the phone', () => {
  it('shows the load error when nothing was read', async () => {
    mockGet.mockRejectedValue(new Error('offline'));
    await open();
    expect(screen.getByText('Could not load meal instructions.')).toBeTruthy();
  });

  it('keeps the form when the save and the read after it both fail', async () => {
    await open();
    await type('Mine.');
    mockGet.mockRejectedValue(new Error('offline'));
    mockPut.mockRejectedValue(new Error('No answer.'));
    await save();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(field().props.value).toBe('Mine.');
    expect(screen.getByText('No answer.')).toBeTruthy();
  });

  it('keeps the form when the save works and the read after it fails', async () => {
    await open();
    await type('Mine.');
    mockGet.mockRejectedValue(new Error('offline'));
    mockPut.mockResolvedValue(saved(4, 'Mine.'));
    await save();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(field().props.value).toBe('Mine.');
    expect(screen.getByText('Saved')).toBeTruthy();
  });

  it('keeps unsaved text when the read after a failed save brings a newer version', async () => {
    await open();
    await type('Mine.');
    mockGet.mockResolvedValue(saved(4, 'Theirs.'));
    mockPut.mockRejectedValue(new Error('No answer.'));
    await save();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(field().props.value).toBe('Mine.');
  });

  it('shows the text as stored after a save, then a newer version', async () => {
    await open();
    await type('Mine  =< ours.');
    mockGet.mockResolvedValue(saved(5, 'Theirs.'));
    mockPut.mockResolvedValue(saved(4, 'Mine ours.'));
    await save();
    expect(field().props.value).toBe('Theirs.');
  });

  it('shows the stored text when it differs from what was sent', async () => {
    await open();
    await type('Mine  =< ours.');
    mockGet.mockResolvedValue(saved(4, 'Mine ours.'));
    mockPut.mockResolvedValue(saved(4, 'Mine ours.'));
    await save();
    expect(field().props.value).toBe('Mine ours.');
  });

  it('keeps what was typed while the save ran', async () => {
    let answer: (value: object) => void = () => undefined;
    mockPut.mockReturnValue(new Promise((done) => (answer = done)));
    await open();
    await type('Mine.');
    await save();
    await type('Mine. More.');
    mockGet.mockResolvedValue(saved(4, 'Mine.'));
    await act(async () => {
      answer(saved(4, 'Mine.'));
      await Promise.resolve();
    });
    await settle();
    expect(field().props.value).toBe('Mine. More.');
  });
});
