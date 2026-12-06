/**
 * The line a CSS `linear-gradient(<angle>, ...)` runs along in a `w` by `h` box, in px from the box's
 * top left: through the centre, along the angle (0deg up, clockwise), long enough that the corners take
 * the end colours. SVG gradients take it as `userSpaceOnUse` x1, y1, x2, y2, which keeps the isolines
 * perpendicular in a box that is not square (an object-bounding-box gradient would skew them).
 */
export const cssGradientLine = (angleDeg: number, w: number, h: number) => {
  const a = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const cx = w / 2;
  const cy = h / 2;
  return { x1: cx - dx * half, y1: cy - dy * half, x2: cx + dx * half, y2: cy + dy * half };
};
