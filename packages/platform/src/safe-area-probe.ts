import type { SafeAreaInsets } from './safe-area';

const px = (value: string, side: string): number => {
  // Safe to read as 0: an engine without layout (jsdom) computes no padding at all, and has no safe area.
  if (value === '') return 0;
  const n = Number.parseFloat(value);
  // A computed padding is otherwise always a length in px; anything else is a broken probe, not a zero inset.
  if (!Number.isFinite(n))
    throw new Error(`Safe area probe: unreadable ${side} padding "${value}"`);
  return n;
};

/**
 * Web: the top and bottom safe-area insets in CSS px, read from `env(safe-area-inset-*)` through a hidden
 * fixed probe (the viewport is `viewport-fit=cover`, ADR-0025). The sides stay 0: no web screen pads by
 * them in JS, and their CSS reads `env()` itself.
 */
export const readSafeAreaInsets = (doc: Document): SafeAreaInsets => {
  const probe = doc.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;' +
    'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
  doc.body.append(probe);
  try {
    const style = getComputedStyle(probe);
    return {
      top: px(style.paddingTop, 'top'),
      right: 0,
      bottom: px(style.paddingBottom, 'bottom'),
      left: 0,
    };
  } finally {
    probe.remove();
  }
};
