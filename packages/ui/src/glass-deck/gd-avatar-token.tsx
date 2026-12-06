'use client';

import { Text } from 'react-native';
import { View } from 'tamagui';
import type { GlassLook } from '../glass/rules';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { GLASS_DECK_COLORS } from './colors';
import { GD_TOKEN, gdInitials, gdTokenLook, type GdTokenState } from './gd-avatar-logic';
import { GdFarPlate } from './gd-far-plate';
import { GdIcon } from './gd-icon';
import { GD_PARTS_STYLE_HREF, gdPartsWebCss } from './gd-parts-web-css';
import { gdTextProps } from './gd-text-props';
import { GD_RADIUS_ROUND } from './radii';
import { gdTextStyle } from './text-style';
import { GLASS_TINTS } from './tuning';
import { useGdTokenPop } from './use-gd-token-pop';
import { useGlassDeckMode } from './use-glass-deck-mode';

export type GdAvatarTokenProps = {
  name: string;
  /** The phone token is 44 px with an optional badge; the desktop token and the list row's disc are 40 px. */
  size: 'phone' | 'desktop' | 'row';
  state: GdTokenState;
  /** A red flag or a draft (phone only); an overdue client has none. */
  badge?: 'flag' | 'draft';
  /** Count up to play the pop (a client was just done). */
  pop?: number;
  /** A done token goes quiet on Today's cleared day (`gdTokenLook`). */
  quiet?: boolean;
  look: GlassLook;
};

const fill = { position: 'absolute', inset: 0 } as const;

/**
 * Web avatar token (shared design.md 9.4). State changes are CSS transitions from `gd-parts-web-css.ts`; the
 * pop is a Web Animation, one curve per keyframe segment. Hidden from assistive technology: the row or
 * button around it carries the client's name.
 */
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
  const reduced = useReducedMotion();
  const rm = reduced ? ' gd-rm' : '';
  const d = GD_TOKEN[size];
  const l = gdTokenLook(state, quiet);
  const ref = useGdTokenPop(pop, reduced);
  return (
    <View
      ref={ref as never}
      aria-hidden
      style={{ width: d, height: d, borderRadius: GD_RADIUS_ROUND }}
    >
      <style href={GD_PARTS_STYLE_HREF} precedence="default">
        {gdPartsWebCss()}
      </style>
      <View className={`gd-fade${rm}`} style={{ ...fill, opacity: state === 'loading' ? 0 : 1 }}>
        <GdFarPlate look={look} radius={GD_RADIUS_ROUND} style={{ width: d, height: d }} />
      </View>
      <View
        className={`gd-fade${rm}`}
        style={{
          ...fill,
          borderRadius: GD_RADIUS_ROUND,
          backgroundColor: GLASS_TINTS[mode].field,
          borderWidth: 1,
          borderColor: c.edge,
          opacity: state === 'loading' ? 1 : 0,
        }}
      />
      <View
        className={`gd-fade${rm}`}
        style={{
          ...fill,
          borderRadius: GD_RADIUS_ROUND,
          backgroundColor: c.lens,
          opacity: l.fill === 'lens' ? 1 : 0,
        }}
      />
      <View
        className={`gd-fade${rm}`}
        style={{
          ...fill,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: l.showInitials ? 1 : 0,
        }}
      >
        <Text {...gdTextProps(gdTextStyle('tokenInitials', 'phone'), c.ink)}>
          {gdInitials(name)}
        </Text>
      </View>
      <View
        className={`gd-icon-in${rm}`}
        style={{
          ...fill,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: l.showCheck ? 1 : 0,
          transform: [{ scale: l.showCheck ? 1 : GD_TOKEN.iconScale }],
        }}
      >
        <GdIcon name="check" use="default" color={quiet ? c.ink2 : c.onLens} />
      </View>
      {badge === undefined ? null : (
        <View
          className={`gd-badge${rm}`}
          style={{
            position: 'absolute',
            top: GD_TOKEN.badgeOut,
            end: GD_TOKEN.badgeOut,
            width: GD_TOKEN.badge,
            height: GD_TOKEN.badge,
            borderRadius: GD_RADIUS_ROUND,
            backgroundColor: c.lens,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: l.showBadge ? 1 : 0,
            transform: [{ scale: l.showBadge ? 1 : GD_TOKEN.iconScale }],
          }}
        >
          <GdIcon name={badge === 'flag' ? 'flag' : 'doc'} use="badge" color={c.onLens} />
        </View>
      )}
    </View>
  );
};
