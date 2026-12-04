import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { isWeb } from '@gymos/platform';

// ponytail: the kit's own number (`QUEUE_ROW_WIDE_PX`, use-queue-row-layout.ts) isn't exported; import it
// when the kit exports it, so the two can't drift.
const WIDE_PX = 560;

/**
 * Which row shape Today's skeleton draws (O66): the loaded row's rule, the width its own layout reports,
 * wide from 560 px. `onLayout` goes on a row's box. Before the first measure a loaded row is narrow; so
 * is the skeleton on native. Web has no measure in the server's HTML, so until one arrives it draws both
 * shapes and CSS shows one by the window (`byWindow`, from 744 px). On web the first measure comes in
 * a layout effect at mount (Tamagui's `emitLayoutSync`), before paint, for this as for a loaded row.
 */
export const useSkeletonShape = () => {
  const [measured, setMeasured] = useState<boolean>();
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    // A 0 width is a box that isn't laid out (hidden, or a DOM with no layout), not a list's width.
    if (layout.width > 0) setMeasured(layout.width >= WIDE_PX);
  };
  const byWindow = isWeb && measured === undefined;
  return {
    wide: byWindow || measured === true,
    narrow: byWindow || measured !== true,
    byWindow,
    onLayout,
  };
};
