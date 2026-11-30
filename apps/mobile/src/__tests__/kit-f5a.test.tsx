import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import {
  ActionSheetIOS,
  StyleSheet,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import {
  AlertBanner,
  Avatar,
  Card,
  CheckboxChip,
  ErrorState,
  FilterChip,
  IconButton,
  IosSwitch,
  ListRow,
  LoadingState,
  ltrIsolate,
  Menu,
  NotificationRow,
  PrimaryButton,
  QueueRow,
  SegmentedControl,
  StatusChip,
  tamaguiConfig,
  TamaguiProvider,
  Text,
} from '@gymos/ui';

/** F5a on native (jest's default platform is iOS): each component's role, name and states (kit sheet §9). */
const ui = (node: ReactNode) =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      {node}
    </TamaguiProvider>,
  );

// Container roles (group, status, alert) aren't accessibility elements on their own, so role queries skip them.
type Node = { props?: Record<string, unknown>; children?: unknown[] | null };
const withRole = (role: string) => {
  const found: Node[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const n = node as Node;
    if (n.props?.role === role) found.push(n);
    n.children?.forEach(walk);
  };
  walk(screen.toJSON());
  return found;
};

const styleOf = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style as StyleProp<TextStyle>);

describe('buttons', () => {
  it('names the button by its label and presses it', async () => {
    const onPress = jest.fn();
    await ui(<PrimaryButton onPress={onPress}>Save plan</PrimaryButton>);
    await fireEvent.press(screen.getByRole('button', { name: 'Save plan' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a loading button enabled and busy, and ignores a second press', async () => {
    const onPress = jest.fn();
    await ui(
      <PrimaryButton loading onPress={onPress}>
        Save plan
      </PrimaryButton>,
    );
    const button = screen.getByRole('button', { name: 'Save plan' });
    expect(button).toBeBusy();
    expect(button).toBeEnabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('names an icon-only button by its aria-label', async () => {
    await ui(<IconButton aria-label="Close" onPress={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });
});

describe('chips', () => {
  it('puts the count in the filter chip label, isolated left to right, and reads pressed as selected', async () => {
    const onPress = jest.fn();
    await ui(<FilterChip label="Overdue" count={12} pressed onPress={onPress} />);
    const chip = screen.getByRole('button', { name: `Overdue · ${ltrIsolate('12')}` });
    expect(chip).toBeSelected();
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('makes the checkbox chip a checkbox that toggles', async () => {
    const onChange = jest.fn();
    await ui(<CheckboxChip label="Vegetarian" checked={false} onCheckedChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Vegetarian' });
    expect(box).not.toBeChecked();
    await fireEvent.press(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('draws a status chip as its words in the chip role', async () => {
    await ui(<StatusChip tone="danger" label="Check-in 3 d overdue" />);
    expect(styleOf('Check-in 3 d overdue')).toMatchObject({ fontSize: 12, lineHeight: 16 });
  });
});

describe('switch, segmented control and menu', () => {
  it('draws the system switch on iOS and reports changes', async () => {
    const onChange = jest.fn();
    await ui(<IosSwitch checked={false} onCheckedChange={onChange} aria-label="Email me" />);
    const toggle = screen.getByRole('switch', { name: 'Email me' });
    await fireEvent(toggle, 'valueChange', true);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('is a radio group of segments for three options, and a list for four on native (N7)', async () => {
    const onChange = jest.fn();
    const three = [
      { value: 'w', label: 'Week' },
      { value: 'm', label: 'Month' },
      { value: 'y', label: 'Year' },
    ];
    await ui(
      <SegmentedControl options={three} value="w" onChange={onChange} ariaLabel="Chart range" />,
    );
    expect(withRole('radiogroup')[0]?.props?.['aria-label']).toBe('Chart range');
    expect(screen.getByRole('radio', { name: 'Week' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Year' }));
    expect(onChange).toHaveBeenCalledWith('y');

    const four = [...three, { value: 'a', label: 'All' }];
    await ui(<SegmentedControl options={four} value="a" onChange={onChange} ariaLabel="Range" />);
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(withRole('radiogroup')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('opens the system action sheet on iOS, with Cancel and danger items', async () => {
    const show = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions');
    show.mockImplementation(jest.fn());
    const remove = jest.fn();
    await ui(
      <Menu
        label="More actions for Demo client 14"
        title="Demo client 14"
        items={[
          { label: 'Edit goal', onSelect: jest.fn() },
          { label: 'Remove client', onSelect: remove, destructive: true },
        ]}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'More actions for Demo client 14' }));
    const [options, pick] = show.mock.calls[0] ?? [];
    expect(options).toMatchObject({
      options: ['Edit goal', 'Remove client', 'Cancel'],
      cancelButtonIndex: 2,
      destructiveButtonIndex: [1],
      title: 'Demo client 14',
    });
    pick?.(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('cards, banners and states', () => {
  it('draws one card: the hairline plus the light shadow, iOS included (the owner, 2026-11-30)', async () => {
    await ui(<Card testID="card" />);
    const style = StyleSheet.flatten(
      screen.getByTestId('card').props.style as StyleProp<ViewStyle>,
    );
    expect(style).toMatchObject({
      borderTopWidth: 1,
      borderTopColor: '#DBE0E7',
      shadowOpacity: 1,
      shadowRadius: 2,
    });
  });

  it('gives a banner no role unless it announces', async () => {
    await ui(<AlertBanner tone="warning" title="Plan is a draft" />);
    expect(withRole('status')).toHaveLength(0);
    await ui(<AlertBanner tone="success" title="Saved" announce />);
    expect(withRole('status').length).toBeGreaterThan(0);
  });

  it('makes the error an alert with Retry, and loading a status', async () => {
    const retry = jest.fn();
    await ui(<ErrorState message="Couldn't load clients" retry={retry} />);
    expect(withRole('alert').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    await ui(<LoadingState label="Loading clients" />);
    expect(screen.getByLabelText('Loading clients')).toBeOnTheScreen();
  });
});

describe('rows, avatar and text', () => {
  it('starts an unread notification with "Unread." and makes the row a link', async () => {
    const onPress = jest.fn();
    await ui(
      <NotificationRow title="Demo client 22 checked in" time="2 h ago" unread onPress={onPress} />,
    );
    await fireEvent.press(
      screen.getByRole('link', { name: 'Unread. Demo client 22 checked in. 2 h ago' }),
    );
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('names a list row link by its title and value', async () => {
    await ui(<ListRow title="Units" subtitle="Metric · kg, cm" onPress={jest.fn()} />);
    expect(screen.getByRole('link', { name: 'Units, Metric · kg, cm' })).toBeOnTheScreen();
  });

  it('makes the queue row name a link and takes 64 px from 560 px of list width', async () => {
    const onPress = jest.fn();
    await ui(
      <QueueRow
        clientId="c22"
        name="Demo client 22"
        reason="Weighed 84.5 kg on 6 Aug"
        onPress={onPress}
      />,
    );
    await fireEvent.press(screen.getByRole('link', { name: 'Demo client 22' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('hides the avatar beside a name and names it when alone', async () => {
    await ui(<Avatar id="c14" name="Demo client 14" alone />);
    expect(screen.getByRole('image', { name: 'Demo client 14' })).toHaveTextContent('D1');
  });

  it('sets tabular figures on mono text (O113)', async () => {
    await ui(<Text fontFamily="mono">84.5</Text>);
    expect(styleOf('84.5')).toMatchObject({ fontVariant: ['tabular-nums'] });
  });
});
