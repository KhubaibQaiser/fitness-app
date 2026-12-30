import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { ListRowMotion, type ListRowMotionProps } from '../../motion/list-row-motion';
import { GroupItem } from './components/group-item';
import { GroupLine } from './components/group-line';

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
