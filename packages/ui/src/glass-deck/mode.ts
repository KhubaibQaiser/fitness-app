/** The two Glass Deck themes (shared design.md section 2). Dark is its own design, not an inversion. */
export type GlassDeckMode = 'light' | 'dark';

/** A value per theme. */
export type PerMode<T> = Readonly<Record<GlassDeckMode, T>>;

export const GLASS_DECK_MODES: readonly GlassDeckMode[] = ['light', 'dark'];
