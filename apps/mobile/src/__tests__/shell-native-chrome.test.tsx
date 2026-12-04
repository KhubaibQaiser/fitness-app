import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { PortalProvider } from 'tamagui';
import { PRIMARY_NAV } from '@gymos/app/features/shell/primary-nav';
import { ScreenPath } from '@gymos/app/features/shell/screen-path';
import { TaskCloseButton } from '@gymos/app/features/shell/task-close-button';
import { useUnsavedEdits } from '@gymos/app/features/shell/unsaved-edits';
import { PathnameProvider } from '@gymos/platform';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import AccountStack from '../../app/(coach)/(account)/_layout';
import ClientsStack from '../../app/(coach)/(clients)/_layout';
import TodayStack from '../../app/(coach)/(today)/_layout';
import ToolsStack from '../../app/(coach)/(tools)/_layout';
import type * as TabSymbols from '../tab-symbols.android';

/**
 * F6 fix round 1, the native chrome jest can reach: Today's header bell (B1), Close's ask branch on a task
 * screen (N4, N8) and Android's bold selected tab icon with its logged fallback to the outline (N2).
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockPush = jest.fn();
type ScreenProps = { name: string; options?: { headerRight?: () => ReactElement } };
const mockScreens: ScreenProps[] = [];
const mockStacks: {
  screenLayout?: unknown;
  screenOptions?: (args: { route: { name: string } }) => object;
}[] = [];
jest.mock('expo-router', () => {
  const Stack = (props: { screenLayout?: unknown; children: ReactNode }) => {
    mockStacks.push(props);
    return props.children;
  };
  Stack.Screen = (props: ScreenProps) => {
    mockScreens.push(props);
    return null;
  };
  return {
    router: {
      push: (href: string) => {
        mockPush(href);
      },
    },
    Stack,
  };
});

jest.mock('@gymos/platform', () => ({
  ...jest.requireActual<object>('@gymos/platform'),
  storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

jest.mock('@gymos/app/api', () => ({
  useMe: () => ({ data: { userId: 'coach-a' } }),
  usePulse: () => ({ isError: false, data: { pulse: { unreadCount: 3 } } }),
}));

const mockBack = jest.fn();
jest.mock('@gymos/app/lib/use-back-navigation', () => ({ useBackOr: () => mockBack }));
// Close's exit hook asks Solito for its router, which needs a navigator this render doesn't have.
jest.mock('solito/navigation', () => ({
  ...jest.requireActual<object>('solito/navigation'),
  useRouter: () => ({ push: mockPush }),
}));

const mockRender = jest.fn();
const mockOutline = jest.fn((name: string) => Promise.resolve({ uri: `outline:${name}` }));
jest.mock('expo-font', () => ({
  loadAsync: () => Promise.resolve(),
  renderToImageAsync: (...args: unknown[]) => mockRender(...args) as unknown,
}));
jest.mock('expo-symbols', () => ({
  unstable_getMaterialSymbolSourceAsync: (name: string) => mockOutline(name),
}));
jest.mock('expo-symbols/androidWeights/bold', () => ({ name: 'MaterialSymbolsBold', font: 1 }));

const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <PortalProvider shouldAddRootHost>{children}</PortalProvider>
  </TamaguiProvider>
);

beforeEach(() => {
  mockBack.mockClear();
  mockPush.mockClear();
});

describe("Today's native bell (B1)", () => {
  it('names the unread count and opens the inbox', async () => {
    await render(<TodayStack />);
    const headerRight = mockScreens.find((s) => s.name === 'index')?.options?.headerRight;
    expect(headerRight).toBeDefined();
    // The coach layout gives every native screen its route.
    await render(
      <Providers>
        <PathnameProvider pathname="/">{headerRight?.()}</PathnameProvider>
      </Providers>,
    );
    await fireEvent.press(screen.getByLabelText('Inbox, 3 unread'));
    expect(mockPush).toHaveBeenCalledWith('/notifications');
  });
});

describe('every tab stack gives each screen its own route (N7)', () => {
  // A background screen reading the focused URL would draw a task's client line under the sheet.
  it.each([
    ['Today', TodayStack],
    ['Clients', ClientsStack],
    ['Tools', ToolsStack],
    ['Account', AccountStack],
  ])('%s', async (_tab, TabStack) => {
    mockStacks.length = 0;
    await render(<TabStack />);
    expect(mockStacks[0]?.screenLayout).toBe(ScreenPath);
  });
});

describe("every tab stack's collapsed bar draws the system material (fix round 3)", () => {
  // Without it the bar stays clear once the large title collapses, and content shows under it.
  it.each([
    ['Today', TodayStack, 'index'],
    ['Clients', ClientsStack, 'clients/index'],
    ['Tools', ToolsStack, 'tools/index'],
    ['Account', AccountStack, 'settings/index'],
  ])('%s', async (_tab, TabStack, root) => {
    mockStacks.length = 0;
    await render(<TabStack />);
    expect(mockStacks[0]?.screenOptions?.({ route: { name: root } })).toMatchObject({
      headerBlurEffect: 'systemChromeMaterial',
    });
  });
});

const Dirty = () => {
  useUnsavedEdits(true);
  return null;
};

describe("a task screen's Close (N4, N8)", () => {
  it('closes at once without unsaved edits', async () => {
    await render(
      <Providers>
        <TaskCloseButton parentHref="/clients/c1" />
      </Providers>,
    );
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('asks first with unsaved edits, and only Discard closes', async () => {
    await render(
      <Providers>
        <Dirty />
        <TaskCloseButton parentHref="/clients/c1" />
      </Providers>,
    );
    // The task's Close comes first; the open dialog adds its own.
    const taskClose = () => {
      const [close] = screen.getAllByLabelText('Close');
      if (close === undefined) throw new Error('no Close button');
      return close;
    };
    await fireEvent.press(taskClose());
    expect(mockBack).not.toHaveBeenCalled();
    expect(screen.getByText('Discard your changes?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(mockBack).not.toHaveBeenCalled();

    await fireEvent.press(taskClose());
    await fireEvent.press(screen.getByText('Discard'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe("Android's tab icons (N2)", () => {
  const symbols = jest.requireActual<typeof TabSymbols>('../tab-symbols.android.ts');

  it("has expo-symbols' own code point for every tab's symbol", () => {
    const table = JSON.parse(
      readFileSync(
        join(dirname(require.resolve('expo-symbols/package.json')), 'build/android/symbols.json'),
        'utf8',
      ),
    ) as Record<string, number>;
    for (const { md } of PRIMARY_NAV) expect(symbols.MD_GLYPHS[md]).toBe(table[md]);
  });

  it('draws the selected tab bolder than the outline', async () => {
    mockRender.mockResolvedValueOnce({ uri: 'bold:group' });
    const selected = await symbols.boldSymbols.getImageSource('group', 24, '#000');
    const unselected = await symbols.outlineSymbols.getImageSource('group', 24, '#000');
    expect(selected).toEqual({ uri: 'bold:group' });
    expect(unselected).toEqual({ uri: 'outline:group' });
    expect(mockRender).toHaveBeenCalledWith(
      String.fromCharCode(0xe7ef),
      expect.objectContaining({ fontFamily: 'MaterialSymbolsBold', size: 24 }),
    );
  });

  it('logs why the bold icon failed and draws the outline', async () => {
    const cause = new Error('font missing');
    mockRender.mockRejectedValueOnce(cause);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const drawn = await symbols.boldSymbols.getImageSource('build', 24, '#000');
    expect(drawn).toEqual({ uri: 'outline:build' });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('"build"'), cause);
    error.mockRestore();
  });
});
