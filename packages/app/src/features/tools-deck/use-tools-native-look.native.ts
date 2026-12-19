import type { TextStyle, ViewStyle } from 'react-native';
import { GLASS_DECK_STRENGTH, GLASS_TINTS, useGdColors, useGlassDeckMode } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import { TOOLS_PANE_RADIUS } from './tools-pane';

/** A display figure at `size`/`line`, the display face's 650 cut and its −.02em (Tools 5.3's `.hn`). */
const figure = (size: number, line: number): TextStyle => ({
  ...gdText('screenTitle', 'phone'),
  fontSize: size,
  lineHeight: line,
  letterSpacing: -0.02 * size,
});

/**
 * Native: the Tools screen's look in the app's mode (docs/revamp/design/tools/design.md 3 to 5, the phone's
 * values; web's are `tools-web-css.ts`). One place for the type and colours the panes, heroes and wells share.
 */
export const useToolsNativeLook = () => {
  const c = useGdColors();
  const mode = useGlassDeckMode();
  const ink2 = { color: c.ink2 };
  return {
    c,
    veil: GLASS_TINTS[mode].veil,
    bar: GLASS_TINTS[mode].bar,
    needA: GLASS_DECK_STRENGTH[mode].needA,
    radius: TOOLS_PANE_RADIUS,
    title: { ...gdText('screenTitle', 'phone'), color: c.inkSky } satisfies TextStyle,
    /** `.hl`: 500 12/16 `ink-2`. */
    label: { ...gdText('smallLabel', 'phone'), ...ink2 } satisfies TextStyle,
    /** `.hn`: 650 28/32 display `ink`. */
    figure: { ...figure(28, 32), color: c.ink } satisfies TextStyle,
    /** `.tri .hn`: the macro figures, 24/28. */
    figureSmall: { ...figure(24, 28), color: c.ink } satisfies TextStyle,
    /** `.hn .u`: 500 14/20 `ink-2`, no tracking. */
    unit: { ...gdText('listRowFigure', 'phone'), ...ink2 } satisfies TextStyle,
    /** `.hsb`: 400 14/20 `ink-2`; 500 in a tone. */
    line: { ...gdText('caption', 'phone'), ...ink2 } satisfies TextStyle,
    lineTone: gdText('listRowFigure', 'phone'),
    /** `.side dt` and `dd`. */
    sideLabel: { ...gdText('smallLabel', 'phone'), ...ink2 } satisfies TextStyle,
    sideValue: { ...gdText('kindLabel', 'phone'), color: c.ink } satisfies TextStyle,
    /** `.kv`: 400 14/20, the name `ink-2`, the value 500 `ink`; the current row 650 `ink`. */
    rowName: { ...gdText('caption', 'phone'), ...ink2 } satisfies TextStyle,
    rowValue: { ...gdText('listRowFigure', 'phone'), color: c.ink } satisfies TextStyle,
    rowCurrent: { ...gdText('kindLabel', 'phone'), color: c.ink } satisfies TextStyle,
    rowSmall: { ...gdText('fieldHelper', 'phone'), ...ink2 } satisfies TextStyle,
    /** `.hlp` and `.units`: 400 12/16 `ink-2`, 8 above. */
    helper: { ...gdText('fieldHelper', 'phone'), ...ink2, marginTop: 8 } satisfies TextStyle,
    /** `.vl`: 500 16/20 `ink`; `.sec` 400 `ink-2`. */
    value: { ...gdText('listRowName', 'phone'), color: c.ink, marginTop: 4 } satisfies TextStyle,
    valueSecond: {
      ...gdText('fieldValue', 'phone'),
      fontSize: 16,
      lineHeight: 20,
      ...ink2,
    } satisfies TextStyle,
    /** `.ends`: 400 12/16 `ink-2`, space between. */
    endsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 } satisfies ViewStyle,
    ends: { ...gdText('fieldHelper', 'phone'), ...ink2 } satisfies TextStyle,
    /** `.pr .nm`: 500 16/20 `ink`. */
    rowLabel: { ...gdText('listRowName', 'phone'), color: c.ink } satisfies TextStyle,
    /** `.msg-in`: 500 14/20 `flag`. */
    error: { ...gdText('fieldError', 'phone'), color: c.flag, flex: 1 } satisfies TextStyle,
    /** `.lnk`: the word in 650 (the 600 cut, O217) `ink`, underlined, at the line's 12/16. */
    link: {
      ...gdText('kindLabel', 'phone'),
      fontSize: 12,
      lineHeight: 16,
      color: c.ink,
      textDecorationLine: 'underline',
    } satisfies TextStyle,
    pane: { borderRadius: TOOLS_PANE_RADIUS } satisfies ViewStyle,
  };
};

export type ToolsNativeLook = ReturnType<typeof useToolsNativeLook>;
