'use client';

import { createRef, useLayoutEffect, useMemo, useState, type RefObject } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { GLASS_DECK_COLORS, GLASS_DECK_SHADOWS, shadowsCss, useGlassDeckMode } from '@gymos/ui';
import type { CardParts, CardRegistry } from './today-card-registry';
import { shortCard } from './today-deck-layout';
import { useCardMotion, type CardMotion } from './use-card-motion';

const PART_NAMES: readonly (keyof CardParts)[] = [
  'card',
  'face',
  'sideA',
  'sideB',
  'shadow',
  'lift',
  'glintA',
  'glintB',
  'act',
  'skip',
];

type PartRefs = Record<keyof CardParts, RefObject<HTMLElement | null>>;

/**
 * One card's parts and place (design.md 3.5 to 3.9): its DOM parts go into the stack's registry for the
 * drag, turn and throw; its height decides which lines a short card drops.
 */
export const useTodayCard = (id: string, registry: CardRegistry, motion: CardMotion) => {
  const mode = useGlassDeckMode();
  const [refs] = useState(
    () => Object.fromEntries(PART_NAMES.map((n) => [n, createRef<HTMLElement>()])) as PartRefs,
  );
  const [height, setHeight] = useState(0);
  // One object per height, so the memoised front and back see the same props on a skip.
  const short = useMemo(
    () => shortCard(height === 0 ? Number.POSITIVE_INFINITY : height),
    [height],
  );

  useLayoutEffect(() => {
    const parts = Object.fromEntries(PART_NAMES.map((n) => [n, refs[n].current]));
    if (Object.values(parts).every((p) => p instanceof HTMLElement))
      registry.set(id, parts as CardParts);
    return () => {
      registry.delete(id);
    };
  }, [id, registry, refs]);

  useCardMotion(refs.card, motion);

  return {
    // React Native's View takes its own ref type; on the web the element is the DOM node.
    refs: refs as unknown as Record<keyof CardParts, RefObject<never>>,
    c: GLASS_DECK_COLORS[mode],
    mode,
    shadowNear: shadowsCss(GLASS_DECK_SHADOWS[mode].shadowNear),
    shadow: shadowsCss(GLASS_DECK_SHADOWS[mode].shadow),
    short,
    onLayout: (e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height),
  };
};
