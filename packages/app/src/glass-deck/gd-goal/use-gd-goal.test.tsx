// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPaceControlView, type PaceControlView } from '../../lib/pace-control';
import { useGdGoal } from './use-gd-goal';

const settings = vi.hoisted(() => ({ reduced: false }));
vi.mock('@gymos/ui', () => ({
  GD_MS: { release: 280 },
  gdSpringEasing: (name: 'layout' | 'control') => name,
  useReducedMotion: () => settings.reduced,
}));
const lineAnimation = vi.fn<Element['animate']>();
const iconAnimation = vi.fn<Element['animate']>();

const belowFloor = buildPaceControlView({
  sex: 'M',
  ageYears: 30,
  heightCm: 175,
  weightKg: 75,
  activity: 1.55,
  preset: 'LOSE',
  rate: 'STANDARD',
  targetKcal: 900,
});
const beyond: PaceControlView = { ...belowFloor, warning: 'beyond' };

const Probe = ({ pace }: { pace: PaceControlView | null }) => {
  const {
    helper,
    line: lineRef,
    icon: iconRef,
  } = useGdGoal({
    pace,
    preset: 'LOSE',
    weightUnit: 'kg',
    emptyHint: 'Enter body details',
    calm: false,
    holdsAtMaintain: false,
  });
  return (
    <section
      ref={(element) => {
        if (element !== null) {
          element.animate = lineAnimation;
          element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 46);
        }
        lineRef.current = element;
      }}
    >
      {helper.tone === null ? null : (
        <span
          ref={(element) => {
            if (element !== null) element.animate = iconAnimation;
            iconRef.current = element;
          }}
        />
      )}
      {helper.text}
    </section>
  );
};

let root: Root;
const draw = (pace: PaceControlView | null) => act(() => root.render(<Probe pace={pace} />));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  settings.reduced = false;
  lineAnimation.mockClear();
  iconAnimation.mockClear();
  root = createRoot(document.createElement('section'));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('the Glass Deck Goal warning motion', () => {
  it('animates the measured line and icon when a warning first appears', () => {
    draw(null);
    expect(lineAnimation).not.toHaveBeenCalled();
    expect(iconAnimation).not.toHaveBeenCalled();

    draw(belowFloor);
    expect(lineAnimation).toHaveBeenCalledExactlyOnceWith(
      [
        { height: '0px', opacity: 0, overflow: 'hidden' },
        { height: '46px', opacity: 1, overflow: 'hidden' },
      ],
      { duration: 492, easing: 'layout' },
    );
    expect(iconAnimation).toHaveBeenCalledExactlyOnceWith(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.16)', offset: 0.35 },
        { transform: 'scale(1)' },
      ],
      { duration: 280, easing: 'control' },
    );

    draw(beyond);
    draw(belowFloor);
    expect(lineAnimation).toHaveBeenCalledOnce();
    expect(iconAnimation).toHaveBeenCalledOnce();

    draw(null);
    draw(belowFloor);
    expect(lineAnimation).toHaveBeenCalledTimes(2);
    expect(iconAnimation).toHaveBeenCalledTimes(2);
  });

  it('skips an already-present warning and does not replay a reduced-motion entrance', () => {
    draw(belowFloor);
    expect(lineAnimation).not.toHaveBeenCalled();
    expect(iconAnimation).not.toHaveBeenCalled();

    draw(null);
    settings.reduced = true;
    draw(belowFloor);

    settings.reduced = false;
    draw(belowFloor);
    expect(lineAnimation).not.toHaveBeenCalled();
    expect(iconAnimation).not.toHaveBeenCalled();
  });
});
