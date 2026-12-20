import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import type { RosterRow } from '@gymos/contracts';
import { GD_SPRINGS, gdRowHeight, useGdColors, type GdListLayout } from '@gymos/ui';
import { clientsRowView } from './clients-copy';
import { CLIENTS_MOTION, clientsEnterDy } from './clients-motion';

/**
 * A native row's colours and words (the client's name and status line, or null for a place still waiting), and
 * its part of the first entrance (design.md 7.1 step 3): from 8 px down at .96 and opacity 0, 28 ms after the row
 * above, on the layout spring. It plays on the row as drawn, like the web's, so it plays again when the tab comes
 * back into view (`entrance` counts them). The screen applies reduced motion itself, so the spring sets
 * `ReduceMotion.Never` (https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility).
 */
export const useClientsNativeRow = (p: {
  row: RosterRow | null;
  today: string;
  list: GdListLayout;
  /** This row's place when it has the entrance to play, else null. */
  enterIndex: number | null;
  entrance: number;
  onShown: (id: string) => void;
}) => {
  const { row, today, list, enterIndex, entrance, onShown } = p;
  const id = row?.id ?? null;
  useEffect(() => {
    if (id !== null) onShown(id);
  }, [id, entrance, onShown]);
  const progress = useSharedValue(enterIndex === null ? 1 : 0);
  // The place it enters from stays put while its entrance runs, after it is no longer asked to play.
  const from = useRef(enterIndex ?? 0);
  if (enterIndex !== null) from.current = enterIndex;
  const dy = clientsEnterDy(from.current, gdRowHeight(list));
  useLayoutEffect(() => {
    if (enterIndex === null) return;
    progress.value = 0;
    progress.value = withDelay(
      enterIndex * CLIENTS_MOTION.enter.stepMs,
      withSpring(1, { ...GD_SPRINGS.layout, reduceMotion: ReduceMotion.Never }),
      ReduceMotion.Never,
    );
  }, [entrance, enterIndex, progress]);
  const { scale } = CLIENTS_MOTION.enter;
  const enterStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: dy * (1 - progress.value) },
      { scale: scale + (1 - scale) * progress.value },
    ],
  }));
  return {
    c: useGdColors(),
    view: row === null ? null : { name: row.name, ...clientsRowView(row, today) },
    enterStyle,
  };
};
