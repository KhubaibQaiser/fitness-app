import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import type { GdSliderProps as WebProps } from './gd-slider';
import { GD_SLIDER_KNOB } from './gd-slider-touch';
import { useGdSliderTouch } from './use-gd-slider-touch.native';

export type GdSliderProps = WebProps;

const ACTIONS = [
  { name: 'increment', label: 'increment' },
  { name: 'decrement', label: 'decrement' },
] as const;

/**
 * Native: the labelled slider (shared design.md 9.35): a rail with named stops, a filled part and a knob, 44 tall.
 * VoiceOver reads it as one adjustable control, named by the screen, with the value in words; swiping up or down
 * steps it by the screen's arrow step (else 1). Touch and motion: `use-gd-slider-touch.native.ts`. Web:
 * `gd-slider.tsx`.
 */
export const GdSlider = (props: GdSliderProps) => {
  const { name, min, max, value, valueText, ticks, floor, waiting = false } = props;
  const s = useGdSliderTouch(props);
  const tick = {
    position: 'absolute',
    width: 2,
    height: 6,
    borderRadius: 1,
    marginStart: -1,
  } as const;
  return (
    <GestureDetector gesture={s.gesture}>
      <Animated.View
        testID="gd-slider"
        onLayout={s.onLayout}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={name}
        accessibilityValue={{ min, max, now: value, text: valueText }}
        accessibilityState={{ disabled: waiting }}
        accessibilityActions={ACTIONS}
        onAccessibilityAction={s.onAccessibilityAction}
        style={[{ height: 44 }, s.boxStyle]}
      >
        <View style={s.rail}>
          <Animated.View
            testID="gd-slider-fill"
            style={[
              {
                position: 'absolute',
                top: 0,
                bottom: 0,
                borderRadius: 3,
                backgroundColor: s.c.lens,
              },
              s.fillStyle,
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            start: GD_SLIDER_KNOB / 2,
            end: GD_SLIDER_KNOB / 2,
            top: 0,
          }}
        >
          {ticks.map((t, i) => (
            // Stops can coincide (Maintain): keyed by place.
            <View
              key={i}
              testID="gd-slider-tick"
              style={[tick, { top: 10, start: s.spot(t), backgroundColor: s.c.ink2 }]}
            />
          ))}
          {floor !== null && floor !== undefined && floor > min && floor < max ? (
            <View
              testID="gd-slider-floor"
              style={[tick, { top: 28, start: s.spot(floor), backgroundColor: s.c.flag }]}
            />
          ) : null}
        </View>
        <Animated.View
          testID="gd-slider-knob"
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: 8,
              width: GD_SLIDER_KNOB,
              height: GD_SLIDER_KNOB,
              borderRadius: GD_SLIDER_KNOB / 2,
              backgroundColor: s.c.lens,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: KNOB_SHADOW,
            },
            s.knobStyle,
          ]}
        >
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: s.c.onLens }} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};

/** `0 1px 0 rgba(255,255,255,.3) inset, 0 6px 14px -6px rgba(0,0,0,.45)` (9.35). */
const KNOB_SHADOW = [
  {
    offsetX: 0,
    offsetY: 1,
    blurRadius: 0,
    spreadDistance: 0,
    color: 'rgba(255,255,255,.3)',
    inset: true,
  },
  { offsetX: 0, offsetY: 6, blurRadius: 14, spreadDistance: -6, color: 'rgba(0,0,0,.45)' },
];
