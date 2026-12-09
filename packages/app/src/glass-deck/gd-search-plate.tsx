'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SEARCH, GdFarPlate, gdPlateHeight } from '@gymos/ui';
import type { GdSearchPlateProps } from './gd-search-plate-types';
import { GdSearchWell } from './gd-search-well';
import { GdSegmented } from './gd-segmented';
import { useGdSearchPlate } from './use-gd-search-plate';

const { plate } = GD_SEARCH;
const fill = { position: 'absolute', inset: 0 } as const;

/**
 * The search plate (shared design.md 9.17): one plate holding the search well over a row of chips, pinned by the
 * screen to the top of its scroller (sticky, z-index 5). At rest it is far glass with no shadow; pinned, near
 * glass with its shadow (a cut). The glass sits under the content in a layer of its own, so the input is never
 * remounted when the plate pins and keeps its focus.
 */
export const GdSearchPlate = ({
  look,
  chips,
  chip,
  onChip,
  chipsLabel,
  pinned,
  busy = false,
  ...well
}: GdSearchPlateProps) => {
  const { sizing, items } = useGdSearchPlate(chips);
  return (
    <View
      aria-busy={busy}
      style={{ position: 'relative', height: gdPlateHeight(), zIndex: plate.zIndex }}
    >
      <View pointerEvents="none" style={fill}>
        {pinned ? (
          <GlassDeckSurface depth="near" radius={plate.radius} style={fill} />
        ) : (
          <GdFarPlate look={look} radius={plate.radius} style={fill} />
        )}
      </View>
      <View style={{ padding: plate.padding, gap: plate.gap }}>
        <GdSearchWell {...well} />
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
