import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from '../../../colors';
import { GdAvatarToken } from '../../../gd-avatar-token/gd-avatar-token';
import { GdIcon } from '../../../gd-icon/gd-icon';
import { GD_LIST, gdRowHeight, gdRowStatusLook } from '../../../gd-list-logic';
import { gdTextProps } from '../../../gd-text-props';
import { GD_RADIUS } from '../../../radii';
import { gdTextStyle } from '../../../text-style';
import { useGlassDeckMode } from '../../../use-glass-deck-mode';
import type { GdListRowProps } from '../../gd-list-row-props';

/**
 * What a list row draws (shared design.md 9.16): the 40 px disc, the name over one status line, the trailing
 * figure. 68 tall on the phone, 56 on desktop; padding 12 in, 16 out; radius 20. `hovered` is the desktop
 * hover fill (a cut, not on the selected row).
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
  const mode = useGlassDeckMode();
  const c = GLASS_DECK_COLORS[mode];
  const s = gdRowStatusLook(statusKind, onLens, mode === 'dark');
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
            {...gdTextProps(gdTextStyle('listRowStatus', 'phone', s.bold), c[s.text])}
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
