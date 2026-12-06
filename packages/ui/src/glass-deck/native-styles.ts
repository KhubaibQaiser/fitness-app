import type { BoxShadowValue } from 'react-native';
import type { ShadowLayer } from './shadows';

/** A shadow layer as React Native's `boxShadow`, which keeps the two layers, the tint and the negative spread. */
export const boxShadowOf = (layers: readonly ShadowLayer[]): BoxShadowValue[] =>
  layers.map((l) => ({
    offsetX: l.x,
    offsetY: l.y,
    blurRadius: l.blur,
    spreadDistance: l.spread,
    color: l.color,
  }));

/** `inset 0 0 0 1px color`: the 1 px inner edge. */
export const insetRing = (color: string, width = 1): BoxShadowValue => ({
  offsetX: 0,
  offsetY: 0,
  blurRadius: 0,
  spreadDistance: width,
  color,
  inset: true,
});

/** `inset 0 1px 0 color`: the 1 px highlight along the top inside a thumb or chip. */
export const insetTop = (color: string): BoxShadowValue => ({
  offsetX: 0,
  offsetY: 1,
  blurRadius: 0,
  spreadDistance: 0,
  color,
  inset: true,
});
