import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactNode } from 'react';
import { Text } from 'react-native';
import { GdAccordion } from '@gymos/app/glass-deck/gd-accordion/gd-accordion.native';
import { GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const ITEMS = [
  { key: 'bmr', title: 'BMR', small: 'Mifflin–St Jeor', body: 'The energy at rest.' },
  { key: 'tdee', title: 'TDEE', small: 'BMR × activity', body: 'The energy in a day.' },
  { key: 'mine', title: 'Mine', small: 'Own parts', body: <Text>Own part</Text> },
] as const;

const wrap = (node: ReactNode) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {node}
  </TamaguiProvider>
);
// One open at a time, as a screen holds it (Tools' `toggle`).
const Screen = ({ start = null }: { start?: string | null }) => {
  const [open, setOpen] = useState<string | null>(start);
  return (
    <GdAccordion
      items={ITEMS}
      open={open}
      onToggle={(key) => setOpen((o) => (o === key ? null : key))}
    />
  );
};
const header = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const c = GLASS_DECK_COLORS.light;
const HIDDEN = { includeHiddenElements: true } as const;

describe('GdAccordion on native (shared 9.40)', () => {
  it('draws each header: title 500 16/20 ink, small 12/16 ink-2, 52 tall, 8 past the words', async () => {
    await render(wrap(<Screen />));
    expect(screen.getByText('BMR')).toHaveStyle({ fontSize: 16, lineHeight: 20, color: c.ink });
    expect(screen.getByText('Mifflin–St Jeor')).toHaveStyle({
      fontSize: 12,
      lineHeight: 16,
      color: c.ink2,
    });
    expect(header('BMR')).toHaveStyle({ marginHorizontal: -8 });
    // The press scales the header's content view, which holds its look.
    const [content] = header('BMR').children;
    if (content === undefined || typeof content === 'string') throw new Error('no header content');
    expect(content).toHaveStyle({
      flexDirection: 'row',
      minHeight: 52,
      paddingVertical: 6,
      paddingHorizontal: 8,
      borderRadius: 12,
      gap: 12,
    });
  });

  it('separates items by a 1 px rule, none above the first', async () => {
    await render(wrap(<Screen />));
    expect(screen.getByTestId('gd-accordion-body-tdee', HIDDEN).parent).toHaveStyle({
      borderTopWidth: 1,
      borderTopColor: c.rule,
    });
    expect(screen.getByTestId('gd-accordion-body-bmr', HIDDEN).parent).not.toHaveStyle({
      borderTopWidth: 1,
    });
  });

  it('opens one at a time; pressing the open one closes it; none open is allowed', async () => {
    await render(wrap(<Screen />));
    expect(header('BMR')).toBeCollapsed();
    await fireEvent.press(header('BMR'));
    expect(header('BMR')).toBeExpanded();
    await fireEvent.press(header('TDEE'));
    expect(header('BMR')).toBeCollapsed();
    expect(header('TDEE')).toBeExpanded();
    await fireEvent.press(header('TDEE'));
    expect(header('TDEE')).toBeCollapsed();
  });

  it('a closed body is folded and out of the accessibility tree; an open one is read', async () => {
    await render(wrap(<Screen start="tdee" />));
    expect(screen.queryByText('The energy at rest.')).toBeNull();
    expect(screen.getByText('The energy in a day.')).toHaveStyle({
      fontSize: 14,
      lineHeight: 20,
      color: c.ink,
      paddingTop: 2,
      paddingBottom: 14,
    });
    expect(screen.getByTestId('gd-accordion-body-bmr', HIDDEN)).toHaveStyle({
      height: 0,
      opacity: 0,
    });
  });

  it("shows the screen's own parts as a body", async () => {
    await render(wrap(<Screen start="mine" />));
    expect(screen.getByText('Own part')).toBeTruthy();
  });
});
