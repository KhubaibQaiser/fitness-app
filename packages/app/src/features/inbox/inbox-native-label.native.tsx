import Animated, { type EntryExitAnimationFunction } from 'react-native-reanimated';
import type { GdColors } from '@gymos/ui';
import { InboxGroupLabel } from './inbox-group-label';
import { INBOX_ROW_SLIDE, inboxLeave } from './inbox-native-motion.native';

const noRef = (_node: unknown): void => undefined;

/**
 * A day group's label (design.md 5.4, 7.1; shared 9.28): it counts as a row in the entrance's stagger and moves in a
 * re-flow like a row, so it takes the rows' entering, exiting and layout animations. Web: `inbox-group-label.tsx`.
 */
export const InboxNativeLabel = ({
  text,
  c,
  reduced,
  entering,
}: {
  text: string;
  c: GdColors;
  reduced: boolean;
  entering: EntryExitAnimationFunction | null;
}) => (
  <Animated.View
    {...(entering === null ? {} : { entering })}
    {...(reduced ? {} : { exiting: inboxLeave, layout: INBOX_ROW_SLIDE })}
  >
    <InboxGroupLabel boxRef={noRef} text={text} c={c} />
  </Animated.View>
);
