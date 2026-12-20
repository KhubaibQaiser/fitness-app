import { View, type DimensionValue } from 'react-native';
import { GD_RADIUS_ROUND, type GdColors } from '@gymos/ui';
import { GdSkeletonBlock } from '../../glass-deck/gd-skeleton-block';

const bar = (width: DimensionValue, height: number, top: number, bottom: number) => (
  <View style={{ marginTop: top, marginBottom: bottom }}>
    <GdSkeletonBlock width={width} height={height} />
  </View>
);

/**
 * A waiting notice row on the phone while the list loads (shared 9.28, design.md 6 state 1): the disc on `field`
 * with an `edge` ring, a name bar 58% x 14, a status bar 36% x 12 and an action bar 28% x 12, breathing through
 * the kit's skeleton block (9.8; still under reduced motion). `label`: the waiting group label, a 48 x 12 bar.
 * Hidden from assistive technology. Web: `inbox-waiting-row.tsx`.
 */
export const InboxNativeWaitingRow = ({ c, label = false }: { c: GdColors; label?: boolean }) => {
  if (label)
    return (
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        style={{ height: 36, paddingTop: 14, paddingHorizontal: 12 }}
      >
        {bar(48, 12, 2, 2)}
      </View>
    );
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        paddingVertical: 14,
        paddingStart: 12,
        paddingEnd: 16,
        minHeight: 92,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: GD_RADIUS_ROUND,
          backgroundColor: c.field,
          borderWidth: 1,
          borderColor: c.edge,
        }}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        {bar('58%', 14, 3, 3)}
        {bar('36%', 12, 5, 3)}
        {bar('28%', 12, 8, 4)}
      </View>
    </View>
  );
};
