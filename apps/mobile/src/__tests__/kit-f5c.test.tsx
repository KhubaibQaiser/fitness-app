import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { PrimaryButton, QueueRow, StatusChip, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/** F5c on native (jest's default platform is iOS): the chip's tones and row C's forms and accessible names. */
const ui = (node: React.ReactNode) =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {node}
    </TamaguiProvider>,
  );
const light = tamaguiConfig.themes.light as unknown as Record<string, { val: string }>;
const token = (name: string) => light[name]?.val;

type Found = ReturnType<typeof screen.getByText>;
const styleOf = (node: Found): ViewStyle & TextStyle =>
  StyleSheet.flatten(node.props.style as StyleProp<ViewStyle & TextStyle>) ?? {};
const ancestor = (node: Found, test: (style: ViewStyle) => boolean) => {
  let n: Found | null = node;
  while (n && !test(styleOf(n))) n = n.parent;
  if (!n) throw new Error('no such ancestor');
  return n;
};
const inside = (child: Found, parent: Found) => {
  for (let n: Found | null = child; n; n = n.parent) if (n === parent) return true;
  return false;
};

describe('the status chip on native (F5c)', () => {
  it('draws calm words in the success wash text, for contrast on a hovered row', async () => {
    await ui(<StatusChip tone="calm" icon="Calendar" label="Check-in due" />);
    expect(styleOf(screen.getByText('Check-in due')).color).toBe(token('statusSuccessWashText'));
  });

  it('draws overdue amber: the warning wash and its text', async () => {
    await ui(<StatusChip tone="warning" icon="Clock" label="Check-in 109 d overdue" />);
    const words = screen.getByText('Check-in 109 d overdue');
    expect(styleOf(words).color).toBe(token('statusWarningWashText'));
    const face = ancestor(words, (s) => s.height === 24);
    expect(styleOf(face).backgroundColor).toBe(token('statusWarningWash'));
  });
});

describe('row C, the narrow queue row (F5c)', () => {
  const RED_FLAG = { tone: 'danger', icon: 'Flag', label: 'Red flag' } as const;
  const OVERDUE = { tone: 'warning', icon: 'Clock', label: 'Check-in 12 d overdue' } as const;
  const REASON = 'Reported dizziness at the 16 Nov check-in';
  const row = (props: Partial<ComponentProps<typeof QueueRow>>) =>
    ui(
      <QueueRow
        clientId="c14"
        name="Demo client 14"
        reason={REASON}
        status={RED_FLAG}
        action={<PrimaryButton onPress={jest.fn()}>Review check-in</PrimaryButton>}
        onPress={jest.fn()}
        {...props}
      />,
    );
  const layout = async (width: number, name = 'Demo client 14') => {
    const frame = ancestor(screen.getByText(name), (s) => s.minHeight !== undefined);
    await fireEvent(frame, 'layout', { nativeEvent: { layout: { width, height: 72 } } });
    return styleOf(ancestor(screen.getByText(name), (s) => s.minHeight !== undefined));
  };

  it('keeps a quiet row to the name, chip and chevron: one element, 72 px, a tap opens the hub', async () => {
    const onPress = jest.fn();
    await row({ status: OVERDUE, onPress });
    expect((await layout(390)).minHeight).toBe(72);
    const link = screen.getByRole('link', { name: 'Demo client 14, Check-in 12 d overdue' });
    expect(screen.getByText('Demo client 14').props.numberOfLines).toBe(2);
    expect(screen.queryByText(REASON)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Review check-in' })).toBeNull();
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('gives the lead row its full reason and one action, which stays its own element', async () => {
    await row({ emphasis: 'lead' });
    await layout(390);
    const link = screen.getByRole('link', { name: `Demo client 14, Red flag, ${REASON}` });
    expect(screen.getByText(REASON).props.numberOfLines).toBeUndefined();
    const action = screen.getByRole('button', { name: 'Review check-in' });
    expect(inside(action, link)).toBe(false);
  });

  it('shows a red-flag or blocked-plan row its reason, with no action', async () => {
    await row({
      emphasis: 'safety',
      status: { tone: 'warningSolid', icon: 'AlertTriangle', label: 'Plan blocked' },
      reason: 'Draft v2 has a peanut meal',
    });
    await layout(390);
    expect(
      screen.getByRole('link', {
        name: 'Demo client 14, Plan blocked, Draft v2 has a peanut meal',
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Review check-in' })).toBeNull();
  });

  it('adds the quiet coach line under the name on narrow rows only', async () => {
    await row({ coach: 'you' });
    await layout(390);
    expect(screen.getByText('Coach: you')).toBeOnTheScreen();
    // The row's name carries the coach line too, in reading order (WCAG 1.3.1).
    expect(
      screen.getByRole('link', { name: 'Demo client 14, Coach: you, Red flag' }),
    ).toBeOnTheScreen();
    await layout(560);
    expect(screen.queryByText('Coach: you')).toBeNull();
  });

  it('keeps the wide row from 560 px: 64 px, a one-line reason, the chip and the action', async () => {
    await row({});
    expect((await layout(560)).minHeight).toBe(64);
    expect(screen.getByText(REASON).props.numberOfLines).toBe(1);
    expect(screen.getByText('Red flag')).toBeOnTheScreen();
    // A quiet wide row shows its reason, so its name carries it, before the chip as drawn.
    expect(
      screen.getByRole('link', { name: `Demo client 14, ${REASON}, Red flag` }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Review check-in' })).toBeOnTheScreen();
  });

  it("keeps the wide row's action column with no action, so the chips line up down a list", async () => {
    await ui(
      <>
        <QueueRow
          clientId="c14"
          name="Demo client 14"
          reason={REASON}
          status={OVERDUE}
          action={<PrimaryButton onPress={jest.fn()}>Review check-in</PrimaryButton>}
          onPress={jest.fn()}
        />
        <QueueRow
          clientId="c15"
          name="Demo client 15"
          reason={REASON}
          status={OVERDUE}
          onPress={jest.fn()}
        />
      </>,
    );
    // The chip column (184) then the action column (152) close each row, so each chip starts at the same x.
    const columns = async (name: string) => {
      await layout(560, name);
      const frame = ancestor(screen.getByText(name), (s) => s.minHeight !== undefined);
      const below = (n: Found): Found[] =>
        (n.children as (Found | string)[]).flatMap((c) =>
          typeof c === 'string' ? [] : [c, ...below(c)],
        );
      return below(frame)
        .map((n) => styleOf(n).width)
        .filter((w) => w === 184 || w === 152);
    };
    expect(await columns('Demo client 14')).toEqual([184, 152]);
    expect(await columns('Demo client 15')).toEqual([184, 152]);
  });
});
