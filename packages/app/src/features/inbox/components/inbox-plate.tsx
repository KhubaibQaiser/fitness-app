'use client';

import { View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SEARCH, GdFarPlate, gdRingFigureText } from '@gymos/ui';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { INBOX_CHIPS, INBOX_WORDS } from '../inbox-copy';
import type { InboxScreenModel } from '../use-inbox-screen';
import { InboxMarkAll } from './inbox-mark-all';

const { plate } = GD_SEARCH;
const fill = { position: 'absolute', inset: 0 } as const;
// Web: the near glass keeps its edge and gives up its own drop shadow; the plate's is the far one, below.
const NO_DROP: ViewStyle & { '--gd-shadow-now': string } = { '--gd-shadow-now': '0 0 #0000' };

/**
 * The filter plate (design.md 5.3): the shared search plate without its search well. One row, the chips
 * ("Show": Needs action and All, counts rolling) at the start and "Mark all read" at the end. Far glass at rest,
 * near glass with the far shadow once rows pass beneath it (4). Loading: `aria-busy`, the counts hidden.
 */
export const InboxPlate = ({ m }: { m: InboxScreenModel }) => (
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
          labelSize={m.sizing.size}
          countsHidden={m.loading}
        />
      </View>
      <InboxMarkAll
        shown={m.markAllShown}
        offline={m.offline}
        size={m.sizing.size}
        pad={m.sizing.markPad}
        gap={6}
        reduced={m.reduced}
        c={m.c}
        onPress={m.onMarkAll}
      />
    </View>
  </View>
);
