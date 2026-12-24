import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GD_FORM } from '../../../ui/src/glass-deck/gd-form-spec';
import { GdHeightField } from './gd-height-field';

type Props = { children?: ReactNode; style?: unknown } & Record<string, unknown>;

vi.mock('react-native', () => ({
  View: ({ children, style: _style, ...rest }: Props) => <section {...rest}>{children}</section>,
  Text: ({ children, style: _style, ...rest }: Props) => <span {...rest}>{children}</span>,
  TextInput: ({
    style: _style,
    onChangeText: _change,
    inputMode: _mode,
    returnKeyType: _key,
    onSubmitEditing: _submit,
    ...rest
  }: Props & Record<string, unknown>) => <input readOnly {...rest} />,
}));
vi.mock('tamagui', () => ({
  View: ({ children, style }: Props) => <main style={style as object}>{children}</main>,
}));
vi.mock('@gymos/ui', () => ({
  GD_FORM,
  GD_FORM_STYLE_HREF: 'gd-form',
  GD_MS: { reduced: 120 },
  gdFormWebCss: () => '',
  gdErrorEdgeShadow: (color: string) => `0 0 0 1px ${color}`,
  gdWellShadowWith: () => '0 1px 0 white',
}));
vi.mock('./use-gd-field', () => ({
  useGdField: ({ group }: { group: { invalid: boolean; lineId: string } }) => ({
    c: { ink: 'black', ink2: 'gray', flag: 'red', well: 'white', focus: 'blue', rule: 'silver' },
    fieldFill: 'white',
    reduced: false,
    focused: false,
    edge: group.invalid ? 'red' : undefined,
    a11y: { 'aria-invalid': group.invalid, 'aria-describedby': group.lineId },
    text: { label: {}, value: {}, unit: {} },
  }),
}));

const draw = (invalid = false) =>
  renderToStaticMarkup(
    <GdHeightField
      id="tools-height"
      feet="5"
      inches="9"
      onFeet={() => undefined}
      onInches={() => undefined}
      group={{ invalid, lineId: 'line' }}
    />,
  );

describe('GdHeightField', () => {
  it('is one group named Height with a Feet and an Inches input', () => {
    const html = draw();
    expect(html).toContain('role="group" aria-label="Height"');
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html.match(/<input/g)).toHaveLength(2);
    expect(html).toMatch(/<input[^>]*id="tools-height-ft"[^>]*aria-label="Feet"[^>]*value="5"/);
    expect(html).toMatch(/<input[^>]*id="tools-height-in"[^>]*aria-label="Inches"[^>]*value="9"/);
  });

  it('puts one error edge on the whole field and points both inputs at the error line', () => {
    expect(draw()).not.toContain('0 0 0 1px red');
    const html = draw(true);
    expect(html).toMatch(/<main style="[^"]*0 0 0 1px red/);
    expect(html.match(/aria-invalid="true"/g)).toHaveLength(2);
    expect(html.match(/aria-describedby="line"/g)).toHaveLength(2);
  });
});
