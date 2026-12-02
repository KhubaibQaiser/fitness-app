/**
 * F8's fixed contract (rulings O52). L1 redraws the art behind these props after the track, so no screen
 * changes. No slot takes a colour, an icon or a label: the tint and the decorative role are fixed per slot.
 */
export type IllustrationSize = 'regular' | 'compact';

export type IllustrationProps = {
  /** `regular` for page-level empty states, `compact` inside a tab or a card. */
  size?: IllustrationSize;
  testID?: string;
};

export type AuthHeroVariant = 'column' | 'band';

export type AuthHeroProps = {
  /** Both fill the box their screen gives them; S01 sets the column's and the band's size. */
  variant: AuthHeroVariant;
  testID?: string;
};
