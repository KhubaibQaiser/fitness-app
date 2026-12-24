import {
  drawStrokes,
  EXPORT_INK,
  EXPORT_PAPER,
  hasInk,
  type Point,
  type SignatureLook,
  type Stroke,
} from './signature-strokes';

type Ctx = Parameters<typeof drawStrokes>[0] & {
  setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
};

/** The canvas surface the controller draws on; a real `HTMLCanvasElement` satisfies it. */
export type CanvasLike = {
  clientWidth: number;
  clientHeight: number;
  width: number;
  height: number;
  getContext: (kind: '2d') => Ctx | null;
  toDataURL: (type: string) => string;
};

const context = (canvas: CanvasLike): Ctx => {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('SignaturePad: the browser gave no 2D canvas context');
  return ctx;
};

/**
 * The web pad's drawing, kept apart from React so it can be tested with a fake canvas. Strokes repaint in
 * the theme's ink at the device pixel ratio; the reported PNG is the same strokes in dark ink on white.
 * A tap draws a dot at once (non-blocking 6), and Clear on an empty pad does nothing.
 */
export const createSignatureController = (env: {
  canvas: () => CanvasLike | null;
  makeCanvas: () => CanvasLike;
  ink: (canvas: CanvasLike) => string;
  ratio: () => number;
  onChange: (pngBase64: string | null) => void;
  onSigned: (signed: boolean) => void;
  strokes?: Stroke[] | undefined;
  look?: SignatureLook | undefined;
}) => {
  const strokes = env.strokes ?? [];
  let drawing = false;

  const paint = () => {
    const canvas = env.canvas();
    if (!canvas) return;
    const ctx = context(canvas);
    const ratio = env.ratio();
    canvas.width = Math.floor(canvas.clientWidth * ratio);
    canvas.height = Math.floor(canvas.clientHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    drawStrokes(ctx, strokes, env.ink(canvas), env.look);
  };

  const exportPng = (canvas: CanvasLike): string => {
    const out = env.makeCanvas();
    out.width = canvas.clientWidth;
    out.height = canvas.clientHeight;
    const ctx = context(out);
    ctx.fillStyle = EXPORT_PAPER;
    ctx.fillRect(0, 0, out.width, out.height);
    drawStrokes(ctx, strokes, EXPORT_INK);
    return out.toDataURL('image/png').split(',')[1] ?? '';
  };

  return {
    paint,
    down: (p: Point) => {
      drawing = true;
      strokes.push([p]);
      paint();
    },
    move: (p: Point) => {
      if (!drawing) return;
      strokes.at(-1)?.push(p);
      paint();
    },
    up: () => {
      const canvas = env.canvas();
      if (!drawing || !canvas) return;
      drawing = false;
      const inked = hasInk(strokes);
      env.onSigned(inked);
      env.onChange(inked ? exportPng(canvas) : null);
    },
    clear: () => {
      if (!hasInk(strokes)) return;
      strokes.length = 0;
      paint();
      env.onSigned(false);
      env.onChange(null);
    },
  };
};
