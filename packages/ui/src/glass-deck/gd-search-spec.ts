import type { GlassDeckMode } from './mode';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';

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
  /** The pinned plate's shadow comes and goes over this (9.17). */
  shadowMs: 240,
  clear: {
    target: 44,
    disc: 24,
    iconSize: 14,
    iconStroke: 2.4,
    hiddenScale: 0.6,
    fadeMs: 240,
    scaleMs: 390,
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

/**
 * The plate's drop shadow, web (9.17, 10.9): none at rest; pinned, the far `shadow` (not the near glass's own),
 * in and out over 240 ms on the browser's default `ease`, as the prototype's `.bar` has it. Reduced motion
 * keeps no box-shadow transition (10.6), so it cuts.
 */
export const gdPlateShadowWith = (
  shadow: string,
  pinned: boolean,
  reduced: boolean,
): { boxShadow: string; transition: string } => ({
  boxShadow: pinned ? shadow : 'none',
  transition: reduced ? 'none' : `box-shadow ${GD_SEARCH.shadowMs}ms ease`,
});

/** The same, with the far shadow of one mode. The web passes `var(--gd-shadow)` through `gdPlateShadowWith`. */
export const gdPlateShadow = (mode: GlassDeckMode, pinned: boolean, reduced: boolean) =>
  gdPlateShadowWith(shadowsCss(GLASS_DECK_SHADOWS[mode].shadow), pinned, reduced);

/** A chip's side padding, inner gap and text size by width (the 9.17 table: under 360, phone, 1024 to 1279, from 1280). */
export const gdChipSizing = (width: number): { padX: number; gap: number; size: number } =>
  width < 360
    ? { padX: 3, gap: 4, size: 12 }
    : width < 1024
      ? { padX: 6, gap: 6, size: 13 }
      : width < 1280
        ? { padX: 4, gap: 4, size: 13 }
        : { padX: 6, gap: 6, size: 14 };
