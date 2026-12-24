import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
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
// `gcTime: Infinity` starts no garbage-collection timers, which otherwise keep Jest alive for five minutes
// (https://tanstack.com/query/v5/docs/framework/react/guides/testing).
const newClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });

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

afterEach(() => put.mockReset());

describe('meal instructions with suspense (native route)', () => {
  it('first load: the skeleton shows, with Save disabled, then the form with the saved text', async () => {
    let answer: (value: { instructions: CoachMealInstructions }) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await open();

    expect(loading()).toBeTruthy();
    // The heading is read; the pulsing placeholders under the loading label are not.
    expect(screen.getByText('Meal AI Planner')).toBeTruthy();
    expect(screen.queryByLabelText('Your instructions')).toBeNull();
    expect(screen.queryByText('Bold')).toBeNull();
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
    // The boundary logs what it caught.
    const logged = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await open();

    await screen.findByText('Could not load meal instructions.');
    expect(screen.queryByLabelText('Your instructions')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(field().props.value).toBe('Back online'));
    expect(get).toHaveBeenCalledTimes(2);
    expect(logged).toHaveBeenCalledWith('AppErrorBoundary', expect.any(Error), expect.any(String));
    logged.mockRestore();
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

  const savedAnswer = (richText: string) => ({
    instructions: {
      ...saved(2, richText),
      previousPlainText: 'Old',
      changed: true,
      numericClaimWarning: false,
    },
  });
  const openCached = async () => {
    const client = newClient();
    client.setQueryData(qk.mealInstructions, { instructions: saved(1, 'Old') });
    await open(client);
    return client;
  };
  // React Query notifies on a timer: let the screen draw the new state before looking.
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 50)));

  it('a save keeps the same input mounted, so focus and scroll stay', async () => {
    get.mockReset();
    get.mockReturnValue(new Promise(() => undefined));
    put.mockResolvedValue(savedAnswer('Server trimmed'));
    await openCached();
    const input = field();

    await fireEvent.changeText(input, 'Server trimmed  ');
    await fireEvent.press(saveButton());
    await screen.findByText('Saved');
    await settle();

    expect(field()).toBe(input);
    expect(field().props.value).toBe('Server trimmed');
  });

  it('typed text is kept when a background refetch brings a newer version', async () => {
    get.mockReset();
    get.mockResolvedValue({ instructions: saved(2, 'Edited elsewhere') });
    const client = await openCached();

    await fireEvent.changeText(field(), 'My unsaved words');
    await act(() => client.refetchQueries({ queryKey: qk.mealInstructions }));
    await settle();

    expect(client.getQueryData(qk.mealInstructions)).toEqual({
      instructions: saved(2, 'Edited elsewhere'),
    });
    expect(field().props.value).toBe('My unsaved words');
  });

  it('text typed while a save is in flight is kept when the save lands', async () => {
    get.mockReset();
    get.mockReturnValue(new Promise(() => undefined));
    let answer: (value: ReturnType<typeof savedAnswer>) => void = () => undefined;
    put.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await openCached();

    await fireEvent.changeText(field(), 'First');
    await fireEvent.press(saveButton());
    await fireEvent.changeText(field(), 'First and more');
    await act(() => answer(savedAnswer('First')));
    await screen.findByText('Saved');
    await settle();

    expect(field().props.value).toBe('First and more');
  });

  it('a read that started before a save and answers after it does not bring the old text back', async () => {
    get.mockReset();
    let answerRead: (value: { instructions: CoachMealInstructions }) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => (answerRead = resolve)));
    get.mockResolvedValue({ instructions: saved(2, 'New words') });
    put.mockResolvedValue(savedAnswer('New words'));
    const client = newClient();
    client.setQueryData(qk.mealInstructions, { instructions: saved(1, 'Old') }, { updatedAt: 0 });
    await open(client);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));

    await fireEvent.changeText(field(), 'New words');
    await fireEvent.press(saveButton());
    await screen.findByText('Saved');
    await act(() => answerRead({ instructions: saved(1, 'Old') }));
    await settle();

    expect(field().props.value).toBe('New words');
    expect(client.getQueryData(qk.mealInstructions)).toMatchObject({
      instructions: { version: 2, richText: 'New words' },
    });
  });

  it('a read that started during a save and answers after it does not bring the old text back', async () => {
    get.mockReset();
    let answerRead: (value: { instructions: CoachMealInstructions }) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => (answerRead = resolve)));
    get.mockResolvedValue({ instructions: saved(2, 'New words') });
    let answerSave: (value: ReturnType<typeof savedAnswer>) => void = () => undefined;
    put.mockReturnValue(new Promise((resolve) => (answerSave = resolve)));
    const client = await openCached();
    get.mockClear();

    await fireEvent.changeText(field(), 'New words');
    await fireEvent.press(saveButton());
    await act(() => {
      void client.refetchQueries({ queryKey: qk.mealInstructions });
    });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    await act(() => answerSave(savedAnswer('New words')));
    await screen.findByText('Saved');
    await act(() => answerRead({ instructions: saved(1, 'Old') }));
    await settle();

    expect(field().props.value).toBe('New words');
  });

  const NOTICE = 'A newer saved version exists. Saving will replace it.';
  // React Native's Jest preset already mocks this and keeps earlier tests' calls.
  const announce = () => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    spy.mockClear();
    return spy;
  };
  const refetchNewer = async (client: QueryClient) => {
    await act(() => client.refetchQueries({ queryKey: qk.mealInstructions }));
    await settle();
  };

  it('a newer saved version under typed text is said once, and the notice goes after a save', async () => {
    const said = announce();
    get.mockReset();
    get.mockResolvedValue({ instructions: saved(2, 'Edited elsewhere') });
    put.mockResolvedValue({ instructions: { ...savedAnswer('Mine').instructions, version: 3 } });
    const client = await openCached();

    await fireEvent.changeText(field(), 'Mine');
    expect(screen.queryByText(NOTICE)).toBeNull();
    await refetchNewer(client);

    expect(screen.getByText(NOTICE)).toBeTruthy();
    expect(field().props.value).toBe('Mine');
    await fireEvent.changeText(field(), 'Mine, longer');
    expect(said.mock.calls.filter(([text]) => text === NOTICE)).toHaveLength(1);

    await fireEvent.press(saveButton());
    await screen.findByText('Saved');
    await settle();
    expect(screen.queryByText(NOTICE)).toBeNull();
    said.mockRestore();
  });

  it('a read that brings this screen’s own save before the save answers raises no notice', async () => {
    get.mockReset();
    let answerRead: (value: { instructions: CoachMealInstructions }) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => (answerRead = resolve)));
    put.mockReturnValue(new Promise(() => undefined));
    const client = newClient();
    client.setQueryData(qk.mealInstructions, { instructions: saved(1, 'Old') }, { updatedAt: 0 });
    await open(client);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));

    await fireEvent.changeText(field(), 'Mine');
    await fireEvent.press(saveButton());
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    await act(() => answerRead({ instructions: saved(2, 'Mine') }));
    await settle();

    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(field().props.value).toBe('Mine');
  });

  it('a save that fails reads again, so a version saved elsewhere still raises the notice', async () => {
    get.mockReset();
    get.mockReturnValueOnce(new Promise(() => undefined));
    get.mockResolvedValue({ instructions: saved(2, 'Edited elsewhere') });
    put.mockRejectedValue(new Error('offline'));
    const client = newClient();
    client.setQueryData(qk.mealInstructions, { instructions: saved(1, 'Old') }, { updatedAt: 0 });
    await open(client);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));

    await fireEvent.changeText(field(), 'Mine');
    await fireEvent.press(saveButton());
    await screen.findByText('offline');

    await screen.findByText(NOTICE);
    expect(field().props.value).toBe('Mine');
  });

  it('a newer version with nothing typed is just shown, with no notice', async () => {
    get.mockReset();
    get.mockResolvedValue({ instructions: saved(2, 'Edited elsewhere') });
    const client = await openCached();

    await refetchNewer(client);

    expect(field().props.value).toBe('Edited elsewhere');
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('this screen’s own save raises no notice, even with text typed while it was in flight', async () => {
    const said = announce();
    get.mockReset();
    get.mockReturnValue(new Promise(() => undefined));
    let answer: (value: ReturnType<typeof savedAnswer>) => void = () => undefined;
    put.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    put.mockRejectedValueOnce(new Error('offline'));
    await openCached();

    await fireEvent.changeText(field(), 'First');
    await fireEvent.press(saveButton());
    await fireEvent.changeText(field(), 'First and more');
    await act(() => answer(savedAnswer('First')));
    await screen.findByText('Saved');
    await settle();
    expect(screen.queryByText(NOTICE)).toBeNull();

    // A later save that fails must not turn the earlier one into "somebody else's version".
    await fireEvent.press(saveButton());
    await screen.findByText('offline');
    expect(screen.queryByText(NOTICE)).toBeNull();
    expect(said.mock.calls.filter(([text]) => text === NOTICE)).toHaveLength(0);
    said.mockRestore();
  });
});
