const OFFSET = { width: 0, height: 1 };

/**
 * The light card shadow (`elevation.card`, `0 1px 2px rgba(22,26,32,0.06)`) per platform. iOS ignores the
 * alpha in `shadowColor`, so there the colour is opaque and the 6% sits in `shadowOpacity`; with the alpha in
 * the colour the shadow drew at full strength. Web keeps the alpha in the colour, and Android draws elevation.
 */
export const cardShadow = (os: string) => {
  if (os === 'android') return { elevation: 1 };
  if (os === 'web')
    return {
      shadowColor: 'rgba(22,26,32,0.06)',
      shadowOffset: OFFSET,
      shadowRadius: 2,
      shadowOpacity: 1,
    };
  return {
    shadowColor: 'rgb(22,26,32)',
    shadowOffset: OFFSET,
    shadowRadius: 2,
    shadowOpacity: 0.06,
  };
};
