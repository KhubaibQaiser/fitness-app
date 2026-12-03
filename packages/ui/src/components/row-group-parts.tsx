import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
import { styled, YStack } from 'tamagui';
import { ListRowMotion, type ListRowMotionProps } from '../motion/list-row-motion';
import { Card } from './card';

/**
 * `Card`'s face (bg.surface, the border.subtle hairline, radius 14, the light shadow) with no padding or gap.
 * It must not clip: on iOS `overflow: hidden` also clips a view's own shadow (O120 keeps it on iOS cards).
 */
export const GroupCard = styled(Card, {
  name: 'RowGroup',
  padding: 0,
  gap: 0,
});

/** The clip, inside the 1 px border: radius 13 (14 less the border), so its corners meet the card's. */
export const GroupClip = styled(YStack, {
  name: 'RowGroupClip',
  borderRadius: 13,
  overflow: 'hidden',
});

const GroupItem = styled(YStack, {
  name: 'RowGroupItem',
  variants: {
    divided: { true: { borderTopWidth: 1, borderTopColor: 'borderSubtle' } },
  } as const,
});

/**
 * The list items, a 1 px `border.subtle` hairline above every row but the first. A row wrapped in
 * `ListRowMotion` gets its item inside the motion, so the hairline moves, and fades, with its row, and the
 * motion stays the top of a removed row (React gives a view transition `exit` only there).
 */
export const groupItems = (children: ReactNode) =>
  Children.toArray(children).map((child, index) => {
    const divided = index > 0;
    if (isValidElement<ListRowMotionProps>(child) && child.type === ListRowMotion) {
      return cloneElement(
        child,
        undefined,
        <GroupItem role="listitem" divided={divided}>
          {child.props.children}
        </GroupItem>,
      );
    }
    return (
      <GroupItem
        key={isValidElement(child) && child.key !== null ? child.key : index}
        role="listitem"
        divided={divided}
      >
        {child}
      </GroupItem>
    );
  });
