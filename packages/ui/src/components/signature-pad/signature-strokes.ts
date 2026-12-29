export type Point = { x: number; y: number };
export type Stroke = Point[];

export type SignatureLook = { inkVar: string; width: number; isSmooth: boolean };

export const KIT_SIGNATURE_LOOK: SignatureLook = {
  inkVar: '--fgPrimary',
  width: 2.5,
  isSmooth: false,
};

type Ctx2d = Pick<
  CanvasRenderingContext2D,
  'beginPath' | 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'stroke' | 'fillRect' | 'clearRect'
> & {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
};

const curveThrough = (ctx: Ctx2d, points: readonly Point[]): void => {
  points.forEach((p, i) => {
    const next = points[i + 1];
    if (next === undefined) ctx.lineTo(p.x, p.y);
    else ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2);
  });
};

/** Draws the strokes; a lone tap draws a dot so a signature is never silently empty. */
export const drawStrokes = (
  ctx: Ctx2d,
  strokes: readonly Stroke[],
  ink: string,
  { width, isSmooth }: Pick<SignatureLook, 'width' | 'isSmooth'> = KIT_SIGNATURE_LOOK,
): void => {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    const [first, ...rest] = stroke;
    if (first === undefined) continue;
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    if (isSmooth && rest.length > 1) curveThrough(ctx, rest);
    else for (const p of rest.length > 0 ? rest : [first]) ctx.lineTo(p.x, p.y);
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
