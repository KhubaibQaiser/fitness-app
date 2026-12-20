import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { makeMutable } from 'react-native-reanimated';
import type { InboxNotice } from '@gymos/app/features/inbox/inbox-copy';
import { InboxNativeRow } from '@gymos/app/features/inbox/inbox-native-row.native';
import { InboxNativeSeat } from '@gymos/app/features/inbox/inbox-native-seat.native';
import { ThemeModeProvider } from '@gymos/platform';
import {
  glassDeckLook,
  tamaguiConfig,
  TamaguiProvider,
  useGdColors,
  type GdColors,
} from '@gymos/ui';

/**
 * Native I4 review fixes (Inbox 7.4, shared 9.28): the status and action icons cross-fade with the row's words
 * (an unread and a read icon stacked, on the row's own progress), and the armed seat's check turns `on-lens`.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The kit's icon is replaced by one that records what it is asked to draw.
const mockIcons: { name: string; color: string }[] = [];
jest.mock('@gymos/ui', () => ({
  ...jest.requireActual<object>('@gymos/ui'),
  GdIcon: (props: { name: string; color: string }) => {
    mockIcons.push({ name: props.name, color: props.color });
    return null;
  },
}));
const seen: { c: GdColors | null } = { c: null };
const colours = (): GdColors => {
  if (seen.c === null) throw new Error('the subject did not render');
  return seen.c;
};
const WithColors = ({ children }: { children: (c: GdColors) => ReactNode }) => {
  const c = useGdColors();
  seen.c = c;
  return children(c);
};
beforeEach(() => {
  mockIcons.length = 0;
});
const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <ThemeModeProvider>
      <GestureHandlerRootView>{children}</GestureHandlerRootView>
    </ThemeModeProvider>
  </TamaguiProvider>
);

const LOOK = glassDeckLook({
  reduceTransparency: false,
  highContrast: false,
  solidBars: false,
  blurUnavailable: false,
});
const notice: InboxNotice = {
  id: 'n1',
  name: 'Ava Brooks',
  family: 'flag',
  icon: 'flag',
  status: 'Red flag raised at check-in',
  action: 'Open client',
  href: '/clients/c1',
  unread: true,
  ms: 0,
  iso: '',
  time: '1 h ago',
  full: '',
  label: 'Ava Brooks. Red flag.',
  markLabel: 'Mark as read: Ava Brooks',
};

describe('the notice row icons change with the row, not at once (B5)', () => {
  it('draws each icon twice, the unread colour and the read colour, so they can cross-fade', async () => {
    await render(
      <Providers>
        <WithColors>
          {(c) => (
            <InboxNativeRow
              n={notice}
              index={0}
              count={1}
              c={c}
              look={LOOK}
              offline={false}
              reduced={false}
              delay={0}
              entering={null}
              onOpen={jest.fn()}
              onMark={jest.fn()}
              onSwipeMark={jest.fn()}
              onSwiped={jest.fn()}
              onDown={jest.fn()}
              onUp={jest.fn()}
              onBox={jest.fn()}
            />
          )}
        </WithColors>
      </Providers>,
    );
    const c = colours();
    const of = (name: string) => mockIcons.filter((i) => i.name === name).map((i) => i.color);
    expect(of('flag')).toEqual([c.flag, c.ink2]);
    expect(of('rightArrow')).toEqual([c.ink, c.ink2]);
  });
});

describe('the armed seat (B4)', () => {
  it('draws an ink check and an on-lens check, cross-faded on the armed progress', async () => {
    await render(
      <Providers>
        <WithColors>
          {(c) => (
            <InboxNativeSeat pull={makeMutable(80)} pop={makeMutable(1)} c={c} reduced={false} />
          )}
        </WithColors>
      </Providers>,
    );
    const c = colours();
    expect(mockIcons.filter((i) => i.name === 'check').map((i) => i.color)).toEqual([
      c.ink,
      c.onLens,
    ]);
  });
});
