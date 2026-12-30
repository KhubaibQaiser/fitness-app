import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { useGroupLayout, useGroupLineFade } from '../../motion/use-list-row-motion.native';
import { GroupCard } from './components/group-card';
import { GroupClip } from './components/group-clip';
import { GroupLine } from './components/group-line';
import { groupItems } from './group-items';

const MovingCard = Animated.createAnimatedComponent(GroupCard);
const MovingClip = Animated.createAnimatedComponent(GroupClip);
const FadingLine = Animated.createAnimatedComponent(GroupLine);

/**
 * Native `RowGroup` (see row-group.tsx). Motion (motion.md §5.1): the card's face and its clip take a layout
 * transition at `base`, on the UI thread, so the bottom edge closes up with the rows and the clip keeps them
 * inside the card. The hairline above a row that becomes first fades out with the move. Reduced motion: they snap.
 */
export const RowGroup = ({ label, children }: { label: string; children: ReactNode }) => {
  const layout = useGroupLayout();
  const lineExit = useGroupLineFade();
  return (
    <MovingCard {...(layout && { layout })}>
      <MovingClip {...(layout && { layout })} role="list" aria-label={label}>
        {groupItems(children, <FadingLine {...(lineExit && { exiting: lineExit })} />, true)}
      </MovingClip>
    </MovingCard>
  );
};
