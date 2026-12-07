import Animated from 'react-native-reanimated';
import { GD_FORM, gdWellShadowNative } from '@gymos/ui';
import { GdCodeCaret } from './gd-code-caret.native';
import type { GdCodeCellProps } from './gd-code-cells-types';
import { GdCodeDigit } from './gd-code-digit';
import { useGdFieldMotion } from './use-gd-field-motion.native';
import { useGdFormColors } from './use-gd-form-colors';

const { cells } = GD_FORM;

/** Native: one of the six cells (9.13), an animated well; the active cell takes the focus look (the ring is an inset shadow). Web: `gd-code-cell.tsx`. */
export const GdCodeCell = ({ cell, focused, edge, arrive, delayMs }: GdCodeCellProps) => {
  const f = useGdFormColors();
  const lit = cell.active && focused;
  const motion = useGdFieldMotion(lit, f.reduced, {
    well: f.c.well,
    field: f.fieldFill,
    ink2: f.c.ink2,
    ink: f.c.ink,
  });
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          flex: 1,
          flexBasis: 0,
          height: cells.height,
          borderRadius: cells.radius,
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: gdWellShadowNative(f.mode, {
            ...(edge === undefined ? {} : { edge }),
            ...(lit ? { focusRing: f.c.focus } : {}),
          }),
        },
        motion.wellStyle,
      ]}
    >
      {cell.digit === '' ? null : (
        <GdCodeDigit key={cell.digit} digit={cell.digit} arrive={arrive} delayMs={delayMs} />
      )}
      {lit && cell.caret ? <GdCodeCaret color={f.c.ink} reduced={f.reduced} /> : null}
    </Animated.View>
  );
};
