import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { GdField } from '@gymos/app/glass-deck/gd-field.native';
import { GD_FORM, GLASS_DECK_COLORS, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const c = GLASS_DECK_COLORS.light;
const HIDDEN = { includeHiddenElements: true } as const;
const wrap = (node: ReactNode) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    {node}
  </TamaguiProvider>
);
const base = { id: 'f-weight', label: 'Weight', value: '75', onChangeText: () => undefined };

describe('GdField on native: unit, group and leaving (shared 9.36, 9.37; #567)', () => {
  it('draws the unit at the label row end, hidden, and speaks it with the label', async () => {
    await render(wrap(<GdField {...base} unit={{ shown: 'kg', spoken: ', in kg' }} />));
    expect(screen.getByLabelText('Weight, in kg')).toBeTruthy();
    expect(screen.queryByText('kg')).toBeNull();
    expect(screen.getByText('kg', HIDDEN)).toHaveStyle({
      position: 'absolute',
      end: GD_FORM.field.labelStart,
      top: GD_FORM.field.labelTop,
      fontSize: 12,
      lineHeight: 16,
      color: c.ink2,
    });
  });

  it('in a group: marked invalid by the group, and no message of its own', async () => {
    await render(
      wrap(
        <GdField {...base} helper="Shown alone" group={{ invalid: true, lineId: 'tools-line' }} />,
      ),
    );
    expect(screen.getByLabelText('Weight').props['aria-invalid']).toBe(true);
    expect(screen.queryByText('Shown alone', HIDDEN)).toBeNull();
    // Nor a spoken hint of its own: the group's line speaks for it.
    expect(screen.getByLabelText('Weight').props.accessibilityHint).toBeUndefined();
  });

  it('a valid group member is not invalid', async () => {
    await render(wrap(<GdField {...base} group={{ invalid: false, lineId: 'tools-line' }} />));
    expect(screen.getByLabelText('Weight').props['aria-invalid']).toBe(false);
  });

  it('tells the screen when it is left', async () => {
    const onBlur = jest.fn();
    await render(wrap(<GdField {...base} onBlur={onBlur} />));
    await fireEvent(screen.getByLabelText('Weight'), 'blur');
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('a number pad gets the iOS Done toolbar of React Native core, with no custom accessory (O461)', async () => {
    await render(wrap(<GdField {...base} input={{ inputMode: 'decimal' }} />));
    const input = screen.getByLabelText('Weight');
    expect(input.props.returnKeyType).toBe('done');
    expect(input.props.inputAccessoryViewButtonLabel).toBe('Done');
    expect(input.props.inputAccessoryViewID).toBeUndefined();
  });

  it("keeps a screen's own return key on a number pad, and leaves a text field alone", async () => {
    const { rerender } = await render(
      wrap(<GdField {...base} input={{ keyboardType: 'number-pad', returnKeyType: 'next' }} />),
    );
    expect(screen.getByLabelText('Weight').props.returnKeyType).toBe('next');
    // No label of ours: React Native names the button for the screen's own key.
    expect(screen.getByLabelText('Weight').props.inputAccessoryViewButtonLabel).toBeUndefined();
    await rerender(wrap(<GdField {...base} input={{ autoComplete: 'off' }} />));
    expect(screen.getByLabelText('Weight').props.returnKeyType).toBeUndefined();
    expect(screen.getByLabelText('Weight').props.inputAccessoryViewButtonLabel).toBeUndefined();
  });
});
