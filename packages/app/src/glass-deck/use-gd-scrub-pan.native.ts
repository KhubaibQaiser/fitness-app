import { usePanGesture } from 'react-native-gesture-handler';

/**
 * Native: the strip's pan as the scrubber's press, moves and release (9.19, "a Gesture Handler `Pan` on the
 * strip"). It begins on touch down, with no minimum distance, so a press off the thumb jumps the list at once.
 * An invisible strip takes no touch (the prototype's `pointer-events: none`): `active` is whether it shows. The callbacks run on the JS thread: they move a scroll view, which is JS's to move.
 */
export const useGdScrubPan = (
  h: {
    begin: (y: number) => void;
    move: (dy: number) => void;
    end: () => void;
  },
  active: boolean,
) =>
  usePanGesture({
    enabled: active,
    runOnJS: true,
    minDistance: 0,
    onBegin: (e) => h.begin(e.y),
    onUpdate: (e) => h.move(e.translationY),
    onFinalize: h.end,
  });
