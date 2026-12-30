import { ViewTransition, type ReactNode } from 'react';
import { listRowTiming } from '../../motion/list-row-timing';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { GroupCard } from './components/group-card';
import { GroupClip } from './components/group-clip';
import { groupItems } from './group-items';

/**
 * A grouped row list, the approved mocks' group card (Today's `.qlist.card`, Clients' `.clist.card`): one card,
 * the rows inside it border-free, a 1 px `border.subtle` hairline above every row but the first. The heading
 * stays outside, above the card; the screen composes that spacing. Two layers: the card draws the face and
 * shadow, and an inner frame clips the rows to the radius, so a row's hover fill and inset focus ring stop at
 * the rounded edge. The inner frame is the list, named by `label`, each row a list item.
 * Web motion (motion.md §5.1): the card has its own view transition, so its bottom edge closes up with the
 * rows at `base` (globals.css paints the face on the moving box). Reduced motion: it snaps.
 * Rows: RowGroup recognises a `ListRowMotion` only as its direct child, and puts the list item and its
 * hairline inside it. Give each child a `key`. To make a row leave, pass `<ListRowMotion key leaving
 * onExited>` around the row here, at the call site, and never inside your own row component: a
 * `ListRowMotion` nested in a component isn't seen, so its row would get a second motion around it, and its
 * hairline would sit outside the fade. Any other child gets a plain `ListRowMotion`, so every row moves.
 */
export const RowGroup = ({ label, children }: { label: string; children: ReactNode }) => {
  const { move } = listRowTiming(useReducedMotion());
  return (
    <ViewTransition
      update={move ? 'gymos-card-move' : 'none'}
      enter="none"
      exit="none"
      default="none"
    >
      <GroupCard>
        <GroupClip role="list" aria-label={label}>
          {groupItems(children)}
        </GroupClip>
      </GroupCard>
    </ViewTransition>
  );
};
