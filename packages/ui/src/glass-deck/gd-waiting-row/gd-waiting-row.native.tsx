import { View } from 'react-native';
import { GLASS_DECK_COLORS } from '../colors';
import { GD_LIST, gdRowHeight, type GdListLayout } from '../gd-list-logic';
import { GD_RADIUS_ROUND } from '../radii';
import { GLASS_TINTS } from '../tuning';
import { useGlassDeckMode } from '../use-glass-deck-mode';

/**
 * The waiting row (9.16, O200): the disc on `field` with an `edge` ring and no initials, a name bar 58% wide
 * by 14 and a status bar 36% by 12, radius 7, and no figure. Hidden from assistive technology. Native: the
 * bars do not breathe yet (the native roster is not built); the web file, `gd-waiting-row.tsx`, has the breath.
 */
// `still` (a failed page's rows) is the web file's: nothing breathes here yet.
export const GdWaitingRow = ({ layout }: { layout: GdListLayout; still?: boolean }) => {
  const mode = useGlassDeckMode();
  const field = GLASS_TINTS[mode].field;
  const w = GD_LIST.waiting;
  const r = GD_LIST.row;
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: gdRowHeight(layout),
        flexDirection: 'row',
        alignItems: 'center',
        gap: r.gap,
        paddingStart: r.padStart,
        paddingEnd: r.padEnd,
      }}
    >
      <View
        style={{
          width: r.disc,
          height: r.disc,
          borderRadius: GD_RADIUS_ROUND,
          backgroundColor: field,
          borderWidth: 1,
          borderColor: GLASS_DECK_COLORS[mode].edge,
        }}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View
          style={{
            width: `${w.nameWidth * 100}%`,
            height: w.nameHeight,
            marginVertical: w.nameGap,
            borderRadius: w.radius,
            backgroundColor: field,
          }}
        />
        <View
          style={{
            width: `${w.statusWidth * 100}%`,
            height: w.statusHeight,
            marginTop: w.statusTop,
            marginBottom: w.statusBottom,
            borderRadius: w.radius,
            backgroundColor: field,
          }}
        />
      </View>
    </View>
  );
};
