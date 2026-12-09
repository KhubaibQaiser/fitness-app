/**
 * The numbers of the search plate (shared design.md 9.17), as data, so the parts hold none of their own and
 * `gd-search-spec.test.ts` can compare each with the doc.
 */
export const GD_SEARCH = {
  plate: { padding: 4, gap: 4, radius: 24, zIndex: 5 },
  well: {
    height: 44,
    radius: 20,
    iconSize: 20,
    iconStroke: 1.75,
    iconStart: 14,
    padStart: 44,
    padEnd: 46,
    focusRing: 2,
    focusRingOffset: -2,
    fillMs: 240,
  },
  clear: {
    target: 44,
    disc: 24,
    iconSize: 14,
    iconStroke: 2.4,
    hiddenScale: 0.6,
    fadeMs: 240,
    scaleMs: 390,
    focusRingOffset: -8,
  },
  /** Desktop only: the "/" key cap. */
  keyCap: { size: 24, radius: 7, end: 12, top: 10, fadeMs: 140, minWidth: 1024 },
  chipHeight: 36,
  placeholder: 'Search by name',
  label: 'Search clients by name',
  clearLabel: 'Clear search',
} as const;

/** The plate's height: the search well, the gap, the chips and the padding on both sides (92). */
export const gdPlateHeight = (): number =>
  GD_SEARCH.well.height + GD_SEARCH.plate.gap + GD_SEARCH.chipHeight + 2 * GD_SEARCH.plate.padding;

/** Pinned once rows pass beneath it: `scrollTop` is greater than the title row's height minus 1 (9.17). */
export const gdPlatePinned = (scrollTop: number, titleHeight: number): boolean =>
  scrollTop > titleHeight - 1;

/** A chip's side padding, inner gap and text size by width (the 9.17 table: under 360, phone, 1024 to 1279, from 1280). */
export const gdChipSizing = (width: number): { padX: number; gap: number; size: number } =>
  width < 360
    ? { padX: 3, gap: 4, size: 12 }
    : width < 1024
      ? { padX: 6, gap: 6, size: 13 }
      : width < 1280
        ? { padX: 4, gap: 4, size: 13 }
        : { padX: 6, gap: 6, size: 14 };
