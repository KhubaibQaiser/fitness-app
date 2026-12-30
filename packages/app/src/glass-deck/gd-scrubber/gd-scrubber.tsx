'use client';

import { View } from 'tamagui';
import { GD_SCRUB, GD_SCRUB_STYLE_HREF, gdScrubWebCss } from '@gymos/ui';
import { gdWebStyle } from '../gd-web-style';
import { GdScrubBubble } from './components/gd-scrub-bubble';
import type { GdScrubberProps } from './gd-scrubber-types';
import { useGdScrubPointer } from './use-gd-scrub-pointer';
import { useGdScrubber } from './use-gd-scrubber';
import { useGdScrubberLook } from './use-gd-scrubber-look';

const { strip: spec, thumb, bubble } = GD_SCRUB;

/**
 * Web: the scrubber (shared design.md 9.19), a hairline at the edge of a long list that names where you are
 * under the thumb. Hidden from assistive technology: the arrow keys move through the list instead. Put it in
 * the list column, outside the scroller. Native: `.native.tsx`.
 */
export const GdScrubber = (props: GdScrubberProps) => {
  const s = useGdScrubber(props);
  const ref = useGdScrubPointer(s, s.shown);
  const { c, reduced } = useGdScrubberLook();
  const rm = reduced ? ' gd-rm' : '';
  if (!props.enabled) return null;
  const travel = `translateY(${s.thumbY}px)`;
  return (
    <View
      ref={ref}
      aria-hidden
      className={`gd-scrub${rm}`}
      style={gdWebStyle({
        position: 'absolute',
        top: s.strip.top,
        height: s.strip.height,
        width: spec.width,
        end: spec.end,
        zIndex: spec.zIndex,
        touchAction: 'none',
        cursor: s.dragging ? 'grabbing' : 'grab',
        opacity: s.shown ? 1 : 0,
        // Invisible, it takes no press and leaves the wheel to the list under it (`.scrub{pointer-events:none}`).
        pointerEvents: s.shown ? 'auto' : 'none',
      })}
    >
      <style href={GD_SCRUB_STYLE_HREF} precedence="default">
        {gdScrubWebCss()}
      </style>
      <View
        className={`gd-scrub-thumb${rm}`}
        style={gdWebStyle({
          position: 'absolute',
          top: thumb.top,
          end: thumb.end,
          width: s.dragging ? thumb.dragWidth : thumb.width,
          height: thumb.height,
          borderRadius: thumb.radius,
          backgroundColor: s.dragging ? c.lens : c.ink2,
          opacity: s.dragging ? 1 : thumb.opacity,
          transform: travel,
        })}
      />
      <View
        pointerEvents="none"
        style={gdWebStyle({ position: 'absolute', top: bubble.top, end: bubble.end })}
      >
        <View
          className={`gd-scrub-bubble${rm}`}
          style={gdWebStyle({
            opacity: s.dragging ? 1 : 0,
            scale: s.dragging ? 1 : bubble.hiddenScale,
            transformOrigin: '100% 50%',
          })}
        >
          {/* The travel is inside the scale, as in the prototype: the bubble grows out to the thumb from 80% of the way. */}
          <View style={gdWebStyle({ transform: travel })}>
            <GdScrubBubble word={s.word} />
          </View>
        </View>
      </View>
    </View>
  );
};
