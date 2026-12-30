import { Text, View } from 'react-native';
import { GdAvatarToken } from '../../../gd-avatar-token/gd-avatar-token';
import { GdIcon } from '../../../gd-icon/gd-icon';
import { GD_LIST, gdRowHeight, gdRowStatusLook } from '../../../gd-list-logic';
import { gdTextProps } from '../../../gd-text-props';
import { GD_RADIUS } from '../../../radii';
import { gdTextStyle } from '../../../text-style';
import { useGdColors, type GdColors } from '../../../use-gd-colors';
import { gdVar } from '../../../web-vars';
import type { GdListRowProps } from '../../gd-list-row-props';

type GdColorKey = keyof GdColors;

const LENS_TEXT = { flag: 'statusLensFlag', over: 'statusLensOver' } as const;

/** The status text colour: the light token, or the lens variable where dark picks another (`web-vars.ts`). */
const statusTextColor = (light: GdColorKey, dark: GdColorKey, c: GdColors): string => {
  if (light === dark) return c[light];
  if (light === 'flag' || light === 'over') return gdVar(LENS_TEXT[light]);
  throw new Error(`GdListRowContent: no lens variable for ${light} (dark: ${dark})`);
};

/**
 * What a list row draws (shared design.md 9.16): the 40 px disc, the name over one status line, the trailing
 * figure. 68 tall on the phone, 56 on desktop; padding 12 in, 16 out; radius 20. `hovered` is the desktop
 * hover fill (a cut, not on the selected row). Colours are `--gd-*` variables, so no mode is read here; the
 * native file is `gd-list-row-content.native.tsx`.
 */
export const GdListRowContent = ({
  name,
  statusKind,
  statusText,
  figure,
  layout,
  selected = false,
  onLens,
  done = false,
  quiet = false,
  look,
  hovered,
}: Omit<GdListRowProps, 'accessibilityLabel' | 'onPress' | 'arrive'> & { hovered: boolean }) => {
  const c = useGdColors();
  const s = gdRowStatusLook(statusKind, onLens, false);
  // The one status text that differs by theme is a kind colour on the lens (`ink` in dark): a variable holds it.
  const textColor = statusTextColor(s.text, gdRowStatusLook(statusKind, onLens, true).text, c);
  const r = GD_LIST.row;
  return (
    <View
      style={{
        height: gdRowHeight(layout),
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.gap,
        paddingStart: r.padStart,
        paddingEnd: r.padEnd,
        borderRadius: GD_RADIUS.row,
        backgroundColor: hovered ? c.hover : 'transparent',
      }}
    >
      <GdAvatarToken
        name={name}
        size="row"
        state={done ? 'done' : 'todo'}
        quiet={quiet}
        look={look}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          {...gdTextProps(
            gdTextStyle(
              'listRowName',
              layout === 'desktop' ? 'desktop' : 'phone',
              selected && layout === 'desktop',
            ),
            c.ink,
          )}
        >
          {name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: GD_LIST.status.iconGap }}>
          {s.icon === null ? null : (
            <GdIcon name={s.icon} use="listStatus" color={c[s.iconColor]} />
          )}
          <Text
            numberOfLines={1}
            style={{ flexShrink: 1 }}
            {...gdTextProps(gdTextStyle('listRowStatus', 'phone', s.bold), textColor)}
          >
            {statusText}
          </Text>
        </View>
      </View>
      {figure === undefined ? null : (
        <Text {...gdTextProps(gdTextStyle('listRowFigure', 'phone'), c[s.figure])}>{figure}</Text>
      )}
    </View>
  );
};
