import { useEffect, useRef, useState } from 'react';
import { drawStrokes, EXPORT_INK, EXPORT_PAPER, hasInk, type Stroke } from './signature-strokes';

type PointerLike = { clientX: number; clientY: number; preventDefault: () => void };

/** Fit the canvas to its box at the device pixel ratio and repaint the strokes in the theme's ink. */
const paint = (canvas: HTMLCanvasElement, strokes: readonly Stroke[]) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('SignaturePad: the browser gave no 2D canvas context');
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(canvas.clientWidth * ratio);
  canvas.height = Math.floor(canvas.clientHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  drawStrokes(ctx, strokes, getComputedStyle(canvas).getPropertyValue('--fgPrimary') || EXPORT_INK);
};

/** The stored PNG: dark ink on white (signature-strokes.ts), as base64 without the data-URL prefix. */
const exportPng = (canvas: HTMLCanvasElement, strokes: readonly Stroke[]): string => {
  const out = document.createElement('canvas');
  out.width = canvas.clientWidth;
  out.height = canvas.clientHeight;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('SignaturePad: the browser gave no 2D canvas context');
  ctx.fillStyle = EXPORT_PAPER;
  ctx.fillRect(0, 0, out.width, out.height);
  drawStrokes(ctx, strokes, EXPORT_INK);
  return out.toDataURL('image/png').split(',')[1] ?? '';
};

/** Web drawing: pointer strokes on a canvas, repainted on resize; Clear on an empty pad does nothing. */
export const useSignatureCanvas = (onChange: (pngBase64: string | null) => void) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    paint(canvas, strokes.current);
    const observer = new ResizeObserver(() => paint(canvas, strokes.current));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const point = (event: PointerLike) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : null;
  };

  const finish = () => {
    const canvas = canvasRef.current;
    if (!drawing.current || !canvas) return;
    drawing.current = false;
    const inked = hasInk(strokes.current);
    setSigned(inked);
    onChange(inked ? exportPng(canvas, strokes.current) : null);
  };

  const canvasProps = {
    ref: canvasRef,
    'aria-hidden': true,
    style: { position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'none' },
    onPointerDown: (event: PointerLike) => {
      const p = point(event);
      if (!p) return;
      event.preventDefault();
      drawing.current = true;
      strokes.current.push([p]);
    },
    onPointerMove: (event: PointerLike) => {
      const p = point(event);
      const canvas = canvasRef.current;
      if (!drawing.current || !p || !canvas) return;
      event.preventDefault();
      strokes.current.at(-1)?.push(p);
      paint(canvas, strokes.current);
    },
    onPointerUp: finish,
    onPointerLeave: finish,
  };

  const clear = () => {
    const canvas = canvasRef.current;
    if (!hasInk(strokes.current) || !canvas) return;
    strokes.current = [];
    paint(canvas, strokes.current);
    setSigned(false);
    onChange(null);
  };

  return { canvasProps, signed, clear };
};
