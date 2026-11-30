export type Point = { x: number; y: number };
export type Stroke = Point[];

type Ctx2d = Pick<
  CanvasRenderingContext2D,
  'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'fillRect' | 'clearRect'
> & {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
};

/** Draws the strokes; a lone tap draws a dot so a signature is never silently empty. */
export const drawStrokes = (ctx: Ctx2d, strokes: readonly Stroke[], ink: string): void => {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    const [first, ...rest] = stroke;
    if (first === undefined) continue;
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    for (const p of rest.length > 0 ? rest : [first]) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
};

/**
 * The stored PNG keeps today's contract: dark ink on white, whatever the screen's theme, so a signature
 * drawn in dark mode still reads on paper and in the hub.
 */
export const EXPORT_INK = '#111111';
export const EXPORT_PAPER = '#ffffff';

export const hasInk = (strokes: readonly Stroke[]): boolean => strokes.some((s) => s.length > 0);
