import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createSignatureController } from './signature-controller';
import {
  EXPORT_INK,
  hasInk,
  KIT_SIGNATURE_LOOK,
  type SignatureLook,
  type Stroke,
} from './signature-strokes';

type PointerLike = { clientX: number; clientY: number; preventDefault: () => void };

/**
 * Web drawing: pointer strokes on a canvas through `createSignatureController`, repainted on resize and on
 * a theme switch (the `<html>` class), so the ink follows the theme (non-blocking 6). Clear on an empty pad does nothing.
 */
export const useSignatureCanvas = (
  onChange: (pngBase64: string | null) => void,
  { strokes, look = KIT_SIGNATURE_LOOK }: { strokes?: Stroke[]; look?: SignatureLook } = {},
) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const latestOnChange = useRef(onChange);
  useLayoutEffect(
    function syncSignatureChangeCallback() {
      latestOnChange.current = onChange;
    },
    [onChange],
  );
  const [signed, setSigned] = useState(() => hasInk(strokes ?? []));
  const [controller] = useState(() =>
    createSignatureController({
      canvas: () => canvasRef.current,
      makeCanvas: () => document.createElement('canvas'),
      ink: () =>
        (canvasRef.current === null
          ? ''
          : getComputedStyle(canvasRef.current).getPropertyValue(look.inkVar)) || EXPORT_INK,
      ratio: () => window.devicePixelRatio || 1,
      onChange: (png) => latestOnChange.current(png),
      onSigned: setSigned,
      strokes,
      look,
    }),
  );

  useEffect(
    function repaintOnResize() {
      const canvas = canvasRef.current;
      if (!canvas) return undefined;
      controller.paint();
      const observer = new ResizeObserver(() => controller.paint());
      observer.observe(canvas);
      return () => observer.disconnect();
    },
    [controller],
  );

  // The ink is `--fgPrimary` under the `<html>` theme class, read when painting: repaint when that class changes.
  useEffect(
    function repaintOnThemeChange() {
      const observer = new MutationObserver(() => controller.paint());
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      return () => observer.disconnect();
    },
    [controller],
  );

  const point = (event: PointerLike) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  };

  const canvasProps = {
    ref: canvasRef,
    'aria-hidden': true,
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' },
    onPointerDown: (event: PointerLike) => {
      const p = point(event);
      if (!p) return;
      event.preventDefault();
      controller.down(p);
    },
    onPointerMove: (event: PointerLike) => {
      const p = point(event);
      if (!p) return;
      event.preventDefault();
      controller.move(p);
    },
    onPointerUp: controller.up,
    onPointerLeave: controller.up,
  };

  return { canvasProps, signed, clear: controller.clear };
};
