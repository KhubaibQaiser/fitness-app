import { styled } from 'tamagui';
import { Card } from '../../card/card';

/**
 * `Card`'s face (bg.surface, the border.subtle hairline, radius 14, the light shadow) with no padding or gap.
 * It must not clip: on iOS `overflow: hidden` also clips a view's own shadow (O120 keeps it on iOS cards).
 */
export const GroupCard = styled(Card, {
  name: 'RowGroup',
  padding: 0,
  gap: 0,
});
