import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SEARCH, GdFarPlate, gdPlateHeight } from '@gymos/ui';
import { GdSearchWell } from '../gd-search-well/gd-search-well';
import { GdSegmented } from '../gd-segmented/gd-segmented';
import type { GdSearchPlateProps } from './gd-search-plate-types';
import { useGdSearchPlate } from './use-gd-search-plate';

const { plate } = GD_SEARCH;
const fill = { position: 'absolute', inset: 0 } as const;
// The near glass keeps its edge and gives up its own (near) drop shadow; the plate's is the far one, below. The
// surface lays the caller's style over its own, and an empty `boxShadow` draws none
// (https://reactnative.dev/docs/view-style-props#boxshadow).
const NO_DROP = { boxShadow: [] };

/**
 * The search plate (shared design.md 9.17): one plate holding the search well over a row of chips, pinned by the
 * screen to the top of its scroller (sticky, z-index 5). At rest it is far glass with no shadow; pinned, near
 * glass (a cut) with the far shadow, which fades over 240 ms on a layer of its own that outlives the swap. The
 * glass sits under the content in a layer of its own, so the input is never
 * remounted when the plate pins and keeps its focus. Native: the web file drops the near glass's own shadow with a
 * CSS variable, which React Native does not read. Web: `gd-search-plate.tsx`.
 */
export const GdSearchPlate = ({
  look,
  chips,
  chip,
  onChip,
  chipsLabel,
  pinned,
  busy = false,
  end,
  testID,
  ...well
}: GdSearchPlateProps) => {
  const { sizing, items, shadow } = useGdSearchPlate(chips, pinned, chip, busy);
  return (
    <View
      testID={testID}
      aria-busy={busy}
      style={{ position: 'relative', height: gdPlateHeight(), zIndex: plate.zIndex }}
    >
      <View pointerEvents="none" style={fill}>
        {pinned ? (
          <GlassDeckSurface depth="near" radius={plate.radius} style={{ ...fill, ...NO_DROP }} />
        ) : (
          <GdFarPlate look={look} radius={plate.radius} style={fill} />
        )}
        <View style={[fill, { borderRadius: plate.radius }, shadow]} />
      </View>
      <View style={{ padding: plate.padding, gap: plate.gap }}>
        <View style={{ flexDirection: 'row', gap: plate.gap }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <GdSearchWell {...well} />
          </View>
          {end}
        </View>
        <GdSegmented
          variant="chips"
          items={items}
          value={chip}
          onChange={onChip}
          label={chipsLabel}
          buttonPadX={sizing.padX}
          gap={sizing.gap}
          labelSize={sizing.size}
          countsHidden={busy}
        />
      </View>
    </View>
  );
};
