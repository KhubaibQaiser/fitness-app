import { useId, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { GlassLook } from '../glass/rules';
import { gdSvgPaint } from './gd-svg-paint';
import { GLASS_SHEEN_STOP, type GlassTintKey } from './glass-spec';
import { gdVar } from './web-vars';

/**
 * Far glass `g1` with its sheen and 1 px edge and NO drop shadow: the list tray's and the token disc's
 * surface (shared design.md 9.16, ruling O200). Far glass has no blur, so this is plain layers on both
 * platforms; `GlassSurfaceBase` draws the shadow, which these two must not have. Only the sheen is clipped to
 * the radius: the children are not, so a row sliding into the tray from outside it shows on its way, as the
 * prototype's rows do.
 *
 * Web: every colour is a `--gd-*` variable keyed on `html.t_dark` (ADR-0028 W1b), so the markup is the same in
 * either theme; the fill and edge follow `glassDeckSpec('far', …)`. The native file is `gd-far-plate.native.tsx`.
 */
export const GdFarPlate = ({
  look,
  radius,
  children,
  style,
  tint = 'g1',
  edge = true,
}: {
  look: GlassLook;
  radius: number;
  /** `gd2` for the 404's back card (inbox design.md 5.12); every other plate is `g1`. */
  tint?: Extract<GlassTintKey, 'g1' | 'gd2'>;
  children?: ReactNode;
  style?: ViewStyle;
  /** The 1 px edge, on by default; off for shared 9.41's help button ("no edge or shadow"). */
  edge?: boolean;
}) => {
  const id = useId();
  const fill = gdVar(look === 'glass' ? tint : 'solidFar');
  const edgeColor = gdVar(look === 'contrast' ? 'ink2' : 'edge');
  const sheen = { stopColor: gdVar('sheenC') };
  return (
    <View style={[{ backgroundColor: fill, borderRadius: radius }, style]}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', inset: 0, borderRadius: radius, overflow: 'hidden' }}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset={0} {...gdSvgPaint({ ...sheen, stopOpacity: gdVar('sheenA') })} />
              <Stop offset={GLASS_SHEEN_STOP} {...gdSvgPaint({ ...sheen, stopOpacity: '0' })} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {children}
      {edge ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: radius,
            borderWidth: 1,
            borderColor: edgeColor,
          }}
        />
      ) : null}
    </View>
  );
};
