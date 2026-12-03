import { Children, isValidElement, type ReactNode } from 'react';
import { styled, YStack } from 'tamagui';
import { Card } from './card';

/** `Card`'s face (bg.surface, the border.subtle hairline, radius 14, the light shadow) with no padding or gap. */
const GroupCard = styled(Card, {
  name: 'RowGroup',
  padding: 0,
  gap: 0,
  overflow: 'hidden',
});

const GroupItem = styled(YStack, {
  name: 'RowGroupItem',
  variants: {
    divided: { true: { borderTopWidth: 1, borderTopColor: 'borderSubtle' } },
  } as const,
});

/**
 * A grouped row list, the approved mocks' group card (Today's `.qlist.card`, Clients' `.clist.card`): one card,
 * the rows inside it border-free, a 1 px `border.subtle` hairline above every row but the first. The heading
 * stays outside, above the card; the screen composes that spacing. Its contents clip to the radius, so a row's
 * hover fill and inset focus ring stop at the rounded edge. A list named by `label`, each row a list item.
 * A leaving row keeps its place, and its hairline rule, until it unmounts; then the new first row drops its line.
 */
export const RowGroup = ({ label, children }: { label: string; children: ReactNode }) => (
  <GroupCard role="list" aria-label={label}>
    {Children.toArray(children).map((child, index) => (
      <GroupItem
        key={isValidElement(child) && child.key !== null ? child.key : index}
        role="listitem"
        divided={index > 0}
      >
        {child}
      </GroupItem>
    ))}
  </GroupCard>
);
