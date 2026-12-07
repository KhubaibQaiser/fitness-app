'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SEGMENTED } from '@gymos/ui';
import { GdSegment } from './gd-segment';
import type { GdSegmentedProps } from './gd-segmented-types';
import { GdThumb } from './gd-thumb';
import { useGdSegmented } from './use-gd-segmented';

/**
 * A segmented control (shared design.md 9.1; the dock is 9.3): a glass track, one sliding thumb, and
 * buttons that fill it. The thumb moves on the control spring; `variant` picks the full control, the phone's
 * quiet tabs or a dock.
 */
export const GdSegmented = ({
  items,
  value,
  onChange,
  variant = 'full',
  semantics = 'pressed',
  equal = false,
  label,
  buttonPadX,
  gap,
  countsHidden = false,
}: GdSegmentedProps) => {
  const spec = GD_SEGMENTED[variant];
  const { place, jump, onTrackLayout, onItemLayout } = useGdSegmented(
    items.map((item) => item.id),
    value,
  );
  const track = (
    <GlassDeckSurface
      depth={spec.depth}
      tint={spec.tint}
      radius={spec.trackRadius}
      // `flexGrow`, not `flex: 1`: on native `flex: 1` sets a zero basis, and in a parent with no set height
      // the track collapses to its padding while the buttons spill out of it.
      style={{ flexDirection: spec.direction, padding: spec.padding, flexGrow: 1 }}
    >
      <GdThumb place={place} radius={spec.thumbRadius} jump={jump} />
      {items.map((item) => (
        <GdSegment
          key={item.id}
          variant={variant}
          label={item.label}
          {...(item.count === undefined ? {} : { count: item.count })}
          {...(item.icon === undefined ? {} : { icon: item.icon })}
          active={item.id === value}
          semantics={semantics}
          equal={equal}
          padX={buttonPadX ?? spec.buttonPadX}
          gap={gap ?? spec.gap}
          countHidden={countsHidden}
          onPress={() => onChange(item.id)}
          onLayout={onItemLayout(item.id)}
        />
      ))}
    </GlassDeckSurface>
  );
  return (
    <View role="group" aria-label={label} onLayout={onTrackLayout}>
      {spec.flat ? (
        // The quiet tabs keep the inset edge and lose the outer shadow. It falls outside the track, so a clip removes it.
        <View style={{ overflow: 'hidden', borderRadius: spec.trackRadius }}>{track}</View>
      ) : (
        track
      )}
    </View>
  );
};
