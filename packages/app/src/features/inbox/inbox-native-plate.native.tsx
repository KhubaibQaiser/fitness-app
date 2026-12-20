import { Text, View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SEARCH, GdFarPlate, GdIcon, gdRingFigureText } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { INBOX_CHIPS, INBOX_WORDS } from './inbox-copy';
import { inboxNativeText } from './inbox-native-type.native';
import type { InboxScreenModel } from './use-inbox-screen';

const { plate } = GD_SEARCH;
const fill = { position: 'absolute', inset: 0 } as const;
// The near glass keeps its edge and gives up its own drop shadow; the plate's is the far one, below
// (https://reactnative.dev/docs/view-style-props#boxshadow).
const NO_DROP = { boxShadow: [] };

/**
 * The filter plate on the phone (design.md 5.3), the shared search plate without its well: the chips at the start
 * and "Mark all read" at the end. Far glass at rest, near glass (blurred only while pinned) with the far shadow
 * once rows pass beneath it (4). Web: `inbox-plate.tsx`.
 */
export const InboxNativePlate = ({ m }: { m: InboxScreenModel }) => {
  const { size, markPad } = m.sizing;
  const shown = m.markAllShown;
  return (
    <View
      testID="inbox-plate"
      aria-busy={m.loading}
      style={{ position: 'relative', height: 44, zIndex: plate.zIndex }}
    >
      <View pointerEvents="none" style={fill}>
        {m.pinned ? (
          <GlassDeckSurface depth="near" radius={plate.radius} style={{ ...fill, ...NO_DROP }} />
        ) : (
          <GdFarPlate look={m.look} radius={plate.radius} style={fill} />
        )}
        <View style={[fill, { borderRadius: plate.radius }, m.plateShadow]} />
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: plate.gap,
          padding: plate.padding,
        }}
      >
        <View style={{ flexShrink: 0 }}>
          <GdSegmented
            variant="chips"
            items={INBOX_CHIPS.map((chip) => ({
              id: chip.id,
              label: chip.label,
              count: gdRingFigureText(m.counts[chip.id]),
            }))}
            value={m.filter}
            onChange={m.onChip}
            label={INBOX_WORDS.chips}
            buttonPadX={m.sizing.chipPadX}
            gap={m.sizing.gap}
            labelSize={size}
            countsHidden={m.loading}
          />
        </View>
        <View
          aria-hidden={!shown}
          pointerEvents={shown && !m.offline ? 'auto' : 'none'}
          style={{ flexShrink: 0, opacity: shown ? (m.offline ? 0.4 : 1) : 0 }}
        >
          <GdPressable
            role="button"
            aria-label={INBOX_WORDS.markAll}
            disabled={!shown || m.offline}
            onPress={m.onMarkAll}
            hitSlopY={4}
            contentStyle={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: size === 12 ? 4 : 6,
              minHeight: 36,
              paddingStart: markPad[0],
              paddingEnd: markPad[1],
              borderRadius: 20,
            }}
          >
            <GdIcon name="check" use="kind" color={m.c.ink} />
            <Text numberOfLines={1} style={[inboxNativeText(size, 500, size), { color: m.c.ink }]}>
              {INBOX_WORDS.markAll}
            </Text>
          </GdPressable>
        </View>
      </View>
    </View>
  );
};
