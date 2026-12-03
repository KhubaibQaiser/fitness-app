import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { useGroupLayout } from '../motion/use-list-row-motion.native';
import { GroupCard, GroupClip, groupItems } from './row-group-parts';

const MovingCard = Animated.createAnimatedComponent(GroupCard);
const MovingClip = Animated.createAnimatedComponent(GroupClip);

/**
 * Native `RowGroup` (see row-group.tsx). Motion (motion.md §5.1): the card's face and its clip take a layout
 * transition at `base`, on the UI thread, so the bottom edge closes up with the rows and the clip keeps them
 * inside the card. Reduced motion: they snap.
 */
export const RowGroup = ({ label, children }: { label: string; children: ReactNode }) => {
  const layout = useGroupLayout();
  return (
    <MovingCard {...(layout && { layout })}>
      <MovingClip {...(layout && { layout })} role="list" aria-label={label}>
        {groupItems(children)}
      </MovingClip>
    </MovingCard>
  );
};
