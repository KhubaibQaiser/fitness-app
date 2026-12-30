import { render, renderHook, screen } from '@testing-library/react-native';
import { AccountErrorLine } from '@gymos/app/features/account/components/account-error-line/account-error-line.native';
import { useAccountNativeScreen } from '@gymos/app/features/account/use-account-native-screen.native';
import { ThemeModeProvider } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * Native A3 (Account 7.1, 7.3): the entrance rises once per visit (each time the route comes into focus), on the
 * commit in which the account is first there, so a block that appears later in that visit does not rise; an error line folds shut with its last words, read by
 * assistive technology only while open. Jest has no UI thread: frames are the simulator pass's to prove.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockModel = { loading: true, say: '' };
jest.mock('@gymos/app/features/account/use-account-screen', () => ({
  useAccountScreen: () => mockModel,
}));
jest.mock('@gymos/platform', () => ({
  ...jest.requireActual<object>('@gymos/platform'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));

const Providers = ({ children }: { children: React.ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <ThemeModeProvider>{children}</ThemeModeProvider>
  </TamaguiProvider>
);

describe('Account entrance (7.1)', () => {
  it('rises on the one commit in which a visit first has the account, never again that visit, and again on the next', async () => {
    const seen: boolean[] = [];
    mockModel.loading = true;
    const hook = await renderHook(
      ({ visit }: { visit: number }) => {
        const { rising } = useAccountNativeScreen(visit);
        seen.push(rising);
        return rising;
      },
      { wrapper: Providers, initialProps: { visit: 1 } },
    );
    expect(seen.every((r) => !r)).toBe(true);
    seen.length = 0;
    mockModel.loading = false;
    await hook.rerender({ visit: 1 });
    expect(seen[0]).toBe(true);
    expect(seen.at(-1)).toBe(false);
    seen.length = 0;
    await hook.rerender({ visit: 1 });
    expect(seen).toEqual([false]);
    // Back from another dock item: the tab stayed mounted, the route came into focus again.
    seen.length = 0;
    await hook.rerender({ visit: 2 });
    expect(seen[0]).toBe(true);
    expect(seen.at(-1)).toBe(false);
  });
});

describe('Account error line (7.3)', () => {
  it('folds shut with its last words, hidden from assistive technology, and is an alert only while open', async () => {
    const view = await render(
      <Providers>
        <AccountErrorLine text="Couldn't save the weight unit." />
      </Providers>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    await view.rerender(
      <Providers>
        <AccountErrorLine text={undefined} />
      </Providers>,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText("Couldn't save the weight unit.")).toBeNull();
    expect(
      screen.getByText("Couldn't save the weight unit.", { includeHiddenElements: true }),
    ).not.toBeVisible();
  });
});
