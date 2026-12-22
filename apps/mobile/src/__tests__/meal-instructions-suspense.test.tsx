import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { qk } from '@gymos/app/api';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { api, type CoachMealInstructions } from '@gymos/contracts';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import MealPlannerPage from '../../app/(coach)/(account)/settings/meal-planner';

/**
 * Suspense spike: the native route draws the shared meal instructions screen, which reads with
 * `useSuspenseQuery` under a shared Suspense, error boundary and skeleton.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));
jest.mock('solito/build/router/use-navigation', () => ({
  useNavigation: () => ({ canGoBack: () => true, addListener: () => () => undefined }),
}));
jest.mock('expo-router', () => ({
  usePathname: () => '/settings/meal-planner',
  useTheme: () => ({ dark: false, colors: { background: '#fff', card: '#fff' } }),
}));

const get = jest.spyOn(api.me.mealInstructions, 'get');
const put = jest.spyOn(api.me.mealInstructions, 'put');

const saved = (version: number, richText: string): CoachMealInstructions => ({
  id: 'm1',
  version,
  richText,
  plainText: richText,
});
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const wrap = (client: QueryClient, children: ReactNode) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <QueryClientProvider client={client}>
        <ScreenPath route={{ name: 'settings/meal-planner' }}>{children}</ScreenPath>
      </QueryClientProvider>
    </TamaguiProvider>
  </SafeAreaProvider>
);
const open = (client = newClient()) => render(wrap(client, <MealPlannerPage />));

// A disabled kit button is not exposed as a role on native, so Save is found by its words.
const saveButton = () => screen.getByText('Save');
const loading = () => screen.queryByLabelText('Loading meal instructions');
const field = () => screen.getByLabelText('Your instructions');

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => put.mockReset());

describe('meal instructions with suspense (native route)', () => {
  it('first load: the skeleton shows, with Save disabled, then the form with the saved text', async () => {
    let answer: (value: { instructions: CoachMealInstructions }) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await open();

    expect(loading()).toBeTruthy();
    expect(saveButton()).toBeDisabled();
    await fireEvent.press(saveButton());
    expect(put).not.toHaveBeenCalled();

    answer({ instructions: saved(1, 'Prefer lentils') });
    await waitFor(() => expect(field().props.value).toBe('Prefer lentils'));
    expect(loading()).toBeNull();
    expect(saveButton()).toBeEnabled();
  });

  it('first load fails: the error state shows, and Try again reads again and draws the form', async () => {
    get.mockReset();
    get.mockRejectedValueOnce(new Error('offline'));
    get.mockResolvedValue({ instructions: saved(1, 'Back online') });
    await open();

    await screen.findByText('Could not load meal instructions.');
    expect(screen.queryByLabelText('Your instructions')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(field().props.value).toBe('Back online'));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('cached data: the form draws at once, with no skeleton', async () => {
    get.mockReset();
    get.mockReturnValue(new Promise(() => undefined));
    const client = newClient();
    client.setQueryData(qk.mealInstructions, { instructions: saved(1, 'From cache') });
    await open(client);

    expect(loading()).toBeNull();
    expect(field().props.value).toBe('From cache');
  });

  it('a failed background refetch keeps the form and throws nothing', async () => {
    get.mockReset();
    get.mockRejectedValue(new Error('offline'));
    const client = newClient();
    // An old answer, so opening the screen reads again behind it.
    client.setQueryData(
      qk.mealInstructions,
      { instructions: saved(1, 'From cache') },
      { updatedAt: 0 },
    );
    await open(client);

    await waitFor(() =>
      expect(client.getQueryState(qk.mealInstructions)?.error?.message).toBe('offline'),
    );
    // React Query notifies on a timer: let the screen draw the failed state before looking.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByText('Could not load meal instructions.')).toBeNull();
    expect(field().props.value).toBe('From cache');
  });

  it('a save shows the new version’s text and keeps the Saved card', async () => {
    get.mockReset();
    get.mockReturnValue(new Promise(() => undefined));
    put.mockResolvedValue({
      instructions: {
        ...saved(2, 'Server trimmed'),
        previousPlainText: 'Old',
        changed: true,
        numericClaimWarning: false,
      },
    });
    const client = newClient();
    client.setQueryData(qk.mealInstructions, { instructions: saved(1, 'Old') });
    await open(client);

    await fireEvent.changeText(field(), 'Server trimmed  ');
    await fireEvent.press(saveButton());

    await screen.findByText('Saved');
    expect(put).toHaveBeenCalledWith('Server trimmed  ');
    expect(field().props.value).toBe('Server trimmed');
  });
});
