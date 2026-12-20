import { useId, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { GlassLook } from '../glass/rules';
import { colorAndOpacity } from './color-mix';
import { glassDeckSpec, type GlassTintKey } from './glass-spec';
import { useGlassDeckMode } from './use-glass-deck-mode';

/**
 * Far glass `g1` with its sheen and 1 px edge and NO drop shadow: the list tray's and the token disc's
 * surface (shared design.md 9.16, ruling O200). Far glass has no blur, so this is plain layers on both
 * platforms; `GlassSurfaceBase` draws the shadow, which these two must not have. Only the sheen is clipped to
 * the radius: the children are not, so a row sliding into the tray from outside it shows on its way, as the
 * prototype's rows do.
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
  const spec = glassDeckSpec('far', useGlassDeckMode(), look, tint);
  const id = useId();
  const sheen = colorAndOpacity(spec.sheen);
  return (
    <View style={[{ backgroundColor: spec.fill, borderRadius: radius }, style]}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', inset: 0, borderRadius: radius, overflow: 'hidden' }}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              {/* iOS drops the alpha of an rgba() stop colour, so the sheen's alpha goes in stopOpacity. */}
              <Stop offset={0} stopColor={sheen.color} stopOpacity={sheen.opacity} />
              <Stop offset={spec.sheenStop} stopColor={sheen.color} stopOpacity={0} />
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
            borderColor: spec.edge,
          }}
        />
      ) : null}
    </View>
  );
};
