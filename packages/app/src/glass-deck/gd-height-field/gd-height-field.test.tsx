import type { CSSProperties, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { GD_FORM } from '@gymos/ui';
import { GdHeightField } from './gd-height-field';

type Props = { children?: ReactNode; style?: unknown } & Record<string, unknown>;

type Input = { 'aria-label': string; onChangeText: (text: string) => void; onBlur: () => void };
const inputs = vi.hoisted((): Input[] => []);
const form = vi.hoisted(
  () =>
    ({
      field: {
        height: 56,
        radius: 16,
        labelStart: 16,
        labelTop: 8,
        labelMs: 140,
        inputPadding: { top: 26, horizontal: 16, bottom: 6 },
        asterisk: { char: '*', gap: 3, weight: 600 },
      },
      pair: { unitTop: 32, inputPadEnd: 36, lineTop: 28, lineWidth: 1, lineHeight: 20 },
    }) satisfies {
      field: Pick<
        typeof GD_FORM.field,
        'height' | 'radius' | 'labelStart' | 'labelTop' | 'labelMs' | 'inputPadding' | 'asterisk'
      >;
      pair: typeof GD_FORM.pair;
    },
);

vi.mock('react-native', () => ({
  View: ({ children, style: _style, ...rest }: Props) => <section {...rest}>{children}</section>,
  Text: ({ children, style: _style, ...rest }: Props) => <span {...rest}>{children}</span>,
  TextInput: ({
    style: _style,
    inputMode: _mode,
    onChangeText,
    onBlur,
    ...rest
  }: Props & Input) => {
    inputs.push({ 'aria-label': rest['aria-label'], onChangeText, onBlur });
    return <input readOnly {...rest} />;
  },
}));
vi.mock('tamagui', () => ({
  View: ({ children, style }: { children?: ReactNode; style?: CSSProperties }) => (
    <main style={style}>{children}</main>
  ),
}));
vi.mock('@gymos/ui', () => ({
  GD_FORM: form,
  GD_FORM_STYLE_HREF: 'gd-form',
  GD_MS: { reduced: 120 },
  gdFormWebCss: () => '',
  gdErrorEdgeShadow: (color: string) => `0 0 0 1px ${color}`,
  gdWellShadowWith: () => '0 1px 0 white',
}));
vi.mock('../gd-field/use-gd-field', () => ({
  useGdField: ({ group }: { group: { invalid: boolean; lineId: string } }) => ({
    c: { ink: 'black', ink2: 'gray', flag: 'red', well: 'white', focus: 'blue', rule: 'silver' },
    fieldFill: 'white',
    reduced: false,
    focused: false,
    onFocus: () => undefined,
    onBlur: () => undefined,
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
  it('hands each half its own typing and leaving', () => {
    const heard: string[] = [];
    const part = (name: string) => {
      const found = inputs.find((input) => input['aria-label'] === name);
      if (found === undefined) throw new Error(`no ${name} input`);
      return found;
    };
    inputs.length = 0;
    renderToStaticMarkup(
      <GdHeightField
        id="tools-height"
        feet=""
        inches=""
        onFeet={(text) => heard.push(`feet ${text}`)}
        onInches={(text) => heard.push(`inches ${text}`)}
        onBlurFeet={() => heard.push('left feet')}
        onBlurInches={() => heard.push('left inches')}
        group={{ invalid: false, lineId: 'line' }}
      />,
    );
    part('Feet').onChangeText('6');
    part('Feet').onBlur();
    part('Inches').onChangeText('2');
    part('Inches').onBlur();
    expect(heard).toEqual(['feet 6', 'left feet', 'inches 2', 'left inches']);
  });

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
