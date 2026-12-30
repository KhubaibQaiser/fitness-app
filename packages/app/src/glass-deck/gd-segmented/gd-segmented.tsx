'use client';

import { View } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SEGMENTED, GlassDeckRecipe } from '@gymos/ui';
import { GdSegment } from './components/gd-segment/gd-segment';
import { GdSegmentedRing } from './components/gd-segmented-ring/gd-segmented-ring';
import { GdThumb } from './components/gd-thumb/gd-thumb';
import type { GdSegmentedProps } from './gd-segmented-types';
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
  describedBy,
  buttonPadX,
  gap,
  buttonMinWidth,
  buttonMinHeight,
  countsHidden = false,
  labelSize,
  iconOnly = false,
}: GdSegmentedProps) => {
  const spec = GD_SEGMENTED[variant];
  const {
    place,
    jump,
    track: trackRef,
    onTrackLayout,
    onItemLayout,
  } = useGdSegmented(
    items.map((item) => item.id),
    value,
  );
  const parts = (
    <>
      <GdThumb place={place} radius={spec.thumbRadius} jump={jump} />
      {items.map((item, i) => (
        <GdSegment
          key={item.id}
          variant={variant}
          label={item.label}
          {...(item.count === undefined ? {} : { count: item.count })}
          {...(item.icon === undefined ? {} : { icon: item.icon })}
          {...(item.name === undefined ? {} : { name: item.name })}
          dim={item.dim === true}
          {...(item.badge === undefined ? {} : { badge: item.badge })}
          {...(item.alert === undefined ? {} : { alert: item.alert })}
          disabled={item.disabled === true}
          done={item.done === true}
          {...(item.mark === undefined ? {} : { mark: item.mark })}
          waits={item.waits === true}
          foot={spec.lastAtFoot && i === items.length - 1}
          active={item.id === value}
          semantics={semantics}
          equal={equal}
          padX={buttonPadX ?? spec.buttonPadX}
          gap={gap ?? spec.gap}
          {...(buttonMinWidth === undefined ? {} : { minWidth: buttonMinWidth })}
          {...(buttonMinHeight === undefined ? {} : { minHeight: buttonMinHeight })}
          grow={spec.grow}
          labelSize={labelSize ?? spec.labelSize}
          countHidden={countsHidden}
          iconOnly={iconOnly}
          onPress={() => onChange(item.id)}
          onLayout={onItemLayout(item.id)}
        />
      ))}
    </>
  );
  // `flexGrow`, not `flex: 1`: on native `flex: 1` sets a zero basis, and in a parent with no set height
  // the track collapses to its padding while the buttons spill out of it.
  const trackStyle = {
    flexDirection: spec.direction,
    padding: spec.padding,
    paddingTop: spec.padTop ?? spec.padding,
    gap: spec.trackGap,
    flexGrow: 1,
  } as const;
  const track =
    spec.depth === 'none' && spec.fill === 'field' ? (
      // The section control (9.23) sits on the control track: the `field` fill with the `rule` ring.
      <GlassDeckRecipe recipe="field" radius={spec.trackRadius} style={trackStyle}>
        {parts}
      </GlassDeckRecipe>
    ) : spec.depth === 'none' ? (
      // The chips (9.17) lie on the search plate, which is their glass.
      <View style={{ ...trackStyle, borderRadius: spec.trackRadius }}>{parts}</View>
    ) : (
      <GlassDeckSurface
        depth={spec.depth}
        tint={spec.tint}
        radius={spec.trackRadius}
        style={trackStyle}
      >
        {parts}
      </GlassDeckSurface>
    );
  return (
    // The sidebar's track runs the window's height, so its group fills the navigation's box.
    <View
      ref={trackRef}
      role="group"
      aria-label={label}
      aria-describedby={describedBy}
      onLayout={onTrackLayout}
      {...{ dataSet: { gdSeg: 'true' } }}
      style={spec.lastAtFoot ? { flex: 1 } : undefined}
    >
      <GdSegmentedRing />
      {spec.flat ? (
        // The quiet tabs keep the inset edge and lose the outer shadow. It falls outside the track, so a clip removes it.
        <View style={{ overflow: 'hidden', borderRadius: spec.trackRadius }}>{track}</View>
      ) : (
        track
      )}
    </View>
  );
};
