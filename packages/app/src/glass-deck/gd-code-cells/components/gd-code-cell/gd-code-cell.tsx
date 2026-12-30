'use client';

import { View } from 'tamagui';
import { GD_FORM, gdWellShadowWith } from '@gymos/ui';
import { gdWebStyle } from '../../../gd-web-style';
import { useGdFormColors } from '../../../use-gd-form-colors';
import type { GdCodeCellProps } from '../../gd-code-cells-types';
import { GdCodeDigit } from '../gd-code-digit/gd-code-digit';

const { cells } = GD_FORM;

/**
 * Web: one of the six cells (9.13): a well, radius 12, the digit centred. The active cell takes the focus look
 * while the input has focus (`field` fill, a 2 px ring) and, while empty, a blinking caret. Hidden from
 * assistive technology: the input says the value. Native: `.native.tsx`.
 */
export const GdCodeCell = ({ cell, focused, edge, arrive, delayMs }: GdCodeCellProps) => {
  const f = useGdFormColors();
  const lit = cell.active && focused;
  return (
    <View
      aria-hidden
      className={`gd-field-ease${f.reduced ? ' gd-rm' : ''}`}
      style={gdWebStyle({
        flex: 1,
        flexBasis: 0,
        height: cells.height,
        borderRadius: cells.radius,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: lit ? f.fieldFill : f.c.well,
        boxShadow: gdWellShadowWith(f.c, edge),
        ...(lit
          ? {
              outlineStyle: 'solid',
              outlineWidth: GD_FORM.field.focusRing,
              outlineOffset: GD_FORM.field.focusRingOffset,
              outlineColor: f.c.focus,
            }
          : null),
      })}
    >
      {cell.digit === '' ? null : (
        <GdCodeDigit key={cell.digit} digit={cell.digit} arrive={arrive} delayMs={delayMs} />
      )}
      {lit && cell.caret ? (
        <View
          className={`gd-caret${f.reduced ? ' gd-rm' : ''}`}
          style={{
            width: cells.caret.width,
            height: cells.caret.height,
            borderRadius: cells.caret.radius,
            backgroundColor: f.c.ink,
          }}
        />
      ) : null}
    </View>
  );
};
