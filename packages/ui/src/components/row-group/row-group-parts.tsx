import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { styled, YStack } from 'tamagui';
import { ListRowMotion, type ListRowMotionProps } from '../../motion/list-row-motion';
import { Card } from '../card/card';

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

const GroupItem = styled(YStack, { name: 'RowGroupItem', position: 'relative' });

/**
 * The 1 px `border.subtle` hairline across the top of every row but the first. It is absolute, so it takes
 * no layout: every row has the same height and content offset, first or not, and the line fades as plain
 * opacity. It comes after the row, so it draws over a row's hover fill.
 */
export const GroupLine = styled(YStack, {
  name: 'RowGroupLine',
  position: 'absolute',
  top: 0,
  start: 0,
  end: 0,
  height: 1,
  backgroundColor: 'borderSubtle',
  pointerEvents: 'none',
});

/**
 * The list items, each row but the first with its hairline (`line`; native passes one that fades out). Every
 * item sits inside a `ListRowMotion`, so the hairline moves, and fades, with its row, and the motion stays the
 * top of a removed row (React gives a view transition `exit` only there). A direct `ListRowMotion` child keeps
 * its own props (`leaving`, `onExited`); any other child gets a plain one, so on web it has its own view
 * transition and stays visible while the card's snapshots are hidden during a move.
 * `opaque` (native) paints each item in the card's colour: a row that grows takes its new height at once, so
 * the rows below (later siblings draw on top) cover its new content until they have slid down. Web clips a
 * growing row's box instead (globals.css); an opaque row there would square off the card's corners mid-move.
 */
export const groupItems = (
  children: ReactNode,
  line: ReactElement = <GroupLine />,
  opaque = false,
) =>
  Children.toArray(children).map((child, index) => {
    const motion = isValidElement<ListRowMotionProps>(child) && child.type === ListRowMotion;
    const item = (
      <GroupItem role="listitem" {...(opaque && { backgroundColor: 'bgSurface' })}>
        {motion ? child.props.children : child}
        {index > 0 && line}
      </GroupItem>
    );
    if (motion) return cloneElement(child, undefined, item);
    return (
      <ListRowMotion key={isValidElement(child) && child.key !== null ? child.key : index}>
        {item}
      </ListRowMotion>
    );
  });
