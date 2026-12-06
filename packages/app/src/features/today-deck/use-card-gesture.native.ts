import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { DRAG, intentOf, release, rubberBand, tiltDeg, type Release } from './today-deck-drag';
import { exclusiveGestures, panGesture, tapGesture, toJS } from './today-legacy-api.native';

/** The face values the drag writes on the UI thread. */
export type Face = {
  x: SharedValue<number>;
  y: SharedValue<number>;
  r: SharedValue<number>;
  s: SharedValue<number>;
  /** The act and skip stamps' opacity (3.9): drag progress, frame by frame. */
  act: SharedValue<number>;
  skip: SharedValue<number>;
};

/** The screen's drag values: the light's follow and the buttons' swell progress. */
export type DragShared = {
  lightX: SharedValue<number>;
  lightY: SharedValue<number>;
  act: SharedValue<number>;
  skip: SharedValue<number>;
};

export type CardGestureEnv = {
  /** Only the top card takes the drag and the tap, and not during the done moment. */
  enabled: boolean;
  canSkip: boolean;
  /** The card's box, for the halves, the bottom 40% and the turn button's target. */
  width: number;
  height: number;
  face: Face;
  drag: DragShared;
  onStart: () => void;
  onRelease: (r: Release, dir: 1 | -1) => void;
};

/** The turn button's 44 px target at the strip's end (3.8): a press there is the button's, not the card's. */
const onTurnButton = (x: number, y: number, width: number) => {
  'worklet';
  return y <= 44 && x >= width - 56 && x <= width - 12;
};

/**
 * Native: the top card's drag and tap (design.md 5.5, 5.6, 6.1), as the designers' notes give it:
 * `Gesture.Exclusive(pan.minDistance(8), tap.maxDuration(400))`. The pan writes the face, the stamps, the
 * light and the swells on the UI thread; the release goes to the JS thread and `release()` decides it. The
 * release speed is the pan's own velocity (Gesture Handler's estimate, not the prototype's last five
 * samples). A press on the turn button belongs to the button.
 */
export const useCardGesture = (env: CardGestureEnv) => {
  const { face, drag, width, height } = env;
  const t0 = useSharedValue(0);
  const low = useSharedValue(false);
  const half = useSharedValue<1 | -1>(1);
  const active = useSharedValue(false);

  const end = (r: {
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    heldMs: number;
    cancelled: boolean;
    dir: 1 | -1;
  }) => {
    const result = release({
      moved: true,
      cancelled: r.cancelled,
      heldMs: r.heldMs,
      dx: r.dx,
      dy: r.dy,
      // Velocity in px/s as two samples a second apart: `velocity()` reads px per ms from them.
      pts: [
        { x: 0, y: 0, t: 0 },
        { x: r.vx, y: r.vy, t: 1000 },
      ],
      canTurn: true,
      canSkip: env.canSkip,
    });
    env.onRelease(result, r.dir);
  };
  const tap = (dir: 1 | -1) => env.onRelease({ kind: 'turn' }, dir);

  const pan = panGesture()
    .enabled(env.enabled)
    .minDistance(DRAG.tapPx)
    .onTouchesDown((e, state) => {
      const t = e.allTouches[0];
      if (t !== undefined && onTurnButton(t.x, t.y, width)) state.fail();
    })
    .onBegin((e) => {
      t0.value = Date.now();
      low.value = e.y > height * DRAG.lowShare;
      half.value = e.x < width / 2 ? -1 : 1;
    })
    .onStart(() => {
      active.value = true;
      toJS(env.onStart)();
    })
    .onUpdate((e) => {
      const { dx, dy } = rubberBand(e.translationX, e.translationY);
      face.x.value = dx;
      face.y.value = dy;
      face.r.value = tiltDeg(dx, low.value);
      face.s.value = DRAG.grow;
      const intent = intentOf(dx, dy);
      face.act.value = intent.kind === 'act' ? intent.progress : 0;
      face.skip.value = intent.kind === 'skip' ? intent.progress : 0;
      drag.lightX.value = dx * DRAG.light;
      drag.lightY.value = dy * DRAG.light;
      drag.act.value = face.act.value;
      drag.skip.value = face.skip.value;
    })
    .onFinalize((e, success) => {
      if (!active.value) return;
      active.value = false;
      toJS(end)({
        dx: face.x.value,
        dy: face.y.value,
        vx: e.velocityX,
        vy: e.velocityY,
        heldMs: Date.now() - t0.value,
        cancelled: !success,
        dir: half.value,
      });
    });

  const turnTap = tapGesture()
    .enabled(env.enabled)
    .maxDuration(DRAG.tapMs)
    .maxDistance(DRAG.tapPx)
    .onTouchesDown((e, state) => {
      const t = e.allTouches[0];
      if (t !== undefined && onTurnButton(t.x, t.y, width)) state.fail();
    })
    .onEnd((e, success) => {
      if (success) toJS(tap)(e.x < width / 2 ? -1 : 1);
    });

  return exclusiveGestures(pan, turnTap);
};
