import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { GD_SCRUB } from '@gymos/ui';
import { GdScrubBubble } from './components/gd-scrub-bubble';
import type { GdScrubberProps } from './gd-scrubber-types';
import { useGdScrubPan } from './use-gd-scrub-pan.native';
import { useGdScrubber } from './use-gd-scrubber';
import { useGdScrubberLook } from './use-gd-scrubber-look';
import { useGdScrubberMotion } from './use-gd-scrubber-motion.native';

const { strip: spec, thumb, bubble } = GD_SCRUB;

/**
 * Native: the scrubber (shared design.md 9.19), a Gesture Handler pan on the strip that scrolls the list; the
 * thumb and bubble ride its place. Hidden from assistive technology. Web: `gd-scrubber.tsx`.
 */
export const GdScrubber = (props: GdScrubberProps) => {
  const s = useGdScrubber(props);
  const { c, reduced } = useGdScrubberLook();
  const motion = useGdScrubberMotion(s, { rest: c.ink2, drag: c.lens }, reduced);
  const pan = useGdScrubPan(s, s.shown);
  if (!props.enabled) return null;
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        pointerEvents={s.shown ? 'auto' : 'none'}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          {
            position: 'absolute',
            top: s.strip.top,
            height: s.strip.height,
            width: spec.width,
            end: spec.end,
            zIndex: spec.zIndex,
          },
          motion.stripStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: thumb.top,
              end: thumb.end,
              height: thumb.height,
              borderRadius: thumb.radius,
            },
            motion.thumbStyle,
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: bubble.top,
              end: bubble.end,
              transformOrigin: 'right center',
            },
            motion.bubbleStyle,
          ]}
        >
          <GdScrubBubble word={s.word} />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
};
