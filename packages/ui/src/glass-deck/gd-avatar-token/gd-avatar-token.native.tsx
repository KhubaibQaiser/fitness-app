import { Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { GLASS_DECK_COLORS } from '../colors';
import { GdFarPlate } from '../gd-far-plate/gd-far-plate';
import { GdIcon } from '../gd-icon/gd-icon';
import { gdTextProps } from '../gd-text-props';
import { GD_RADIUS_ROUND } from '../radii';
import { gdTextStyle } from '../text-style';
import { GLASS_TINTS } from '../tuning';
import { useGlassDeckMode } from '../use-glass-deck-mode';
import { GD_TOKEN, gdInitials, gdTokenLook } from './gd-avatar-logic';
import type { GdAvatarTokenProps } from './gd-avatar-token';
import { useGdTokenMotion } from './use-gd-token-motion.native';

const fill = { position: 'absolute', inset: 0 } as const;

/** Native avatar token (shared design.md 9.4); the web file is `gd-avatar-token.tsx`. Hidden from assistive technology like it. */
export const GdAvatarToken = ({
  name,
  size,
  state,
  badge,
  pop = 0,
  quiet = false,
  look,
}: GdAvatarTokenProps) => {
  if (badge !== undefined && size !== 'phone')
    throw new Error('GdAvatarToken: only the phone token has a badge');
  const mode = useGlassDeckMode();
  const c = GLASS_DECK_COLORS[mode];
  const d = GD_TOKEN[size];
  const l = gdTokenLook(state, quiet);
  const initials = gdInitials(name);
  const m = useGdTokenMotion(state, badge !== undefined, pop);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width: d, height: d, borderRadius: GD_RADIUS_ROUND }, m.wrap]}
    >
      <Animated.View style={[fill, m.plate]}>
        <GdFarPlate look={look} radius={GD_RADIUS_ROUND} style={{ width: d, height: d }} />
      </Animated.View>
      <Animated.View
        style={[
          fill,
          {
            borderRadius: GD_RADIUS_ROUND,
            backgroundColor: GLASS_TINTS[mode].field,
            borderWidth: 1,
            borderColor: c.edge,
          },
          m.field,
        ]}
      />
      {/* The quiet done token keeps the glass plate only. On its own view: an animated style's opacity
          overrides a static one on the same view, so the lens stayed solid on the cleared day. */}
      <Animated.View style={[fill, quiet ? { opacity: 0 } : null]}>
        <Animated.View
          style={[fill, { borderRadius: GD_RADIUS_ROUND, backgroundColor: c.lens }, m.lens]}
        />
      </Animated.View>
      <Animated.View style={[fill, { alignItems: 'center', justifyContent: 'center' }, m.initials]}>
        {initials === null ? (
          <GdIcon name="user" color={c.ink} />
        ) : (
          <Text {...gdTextProps(gdTextStyle('tokenInitials', 'phone'), c.ink)}>{initials}</Text>
        )}
      </Animated.View>
      <Animated.View style={[fill, { alignItems: 'center', justifyContent: 'center' }, m.check]}>
        {l.showCheck ? (
          <GdIcon name="check" use="default" color={quiet ? c.ink2 : c.onLens} />
        ) : null}
      </Animated.View>
      {badge === undefined ? null : (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: GD_TOKEN.badgeOut,
              end: GD_TOKEN.badgeOut,
              width: GD_TOKEN.badge,
              height: GD_TOKEN.badge,
              borderRadius: GD_RADIUS_ROUND,
              backgroundColor: c.lens,
              alignItems: 'center',
              justifyContent: 'center',
            },
            m.badge,
          ]}
        >
          <GdIcon name={badge === 'flag' ? 'flag' : 'doc'} use="badge" color={c.onLens} />
        </Animated.View>
      )}
    </Animated.View>
  );
};
