type Point = { x: number; y: number };

const CURVE_STEPS = 32;

const cubicLength = (p0: Point, p1: Point, p2: Point, p3: Point): number => {
  let length = 0;
  let prev = p0;
  for (let step = 1; step <= CURVE_STEPS; step += 1) {
    const t = step / CURVE_STEPS;
    const u = 1 - t;
    const point = {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    };
    length += Math.hypot(point.x - prev.x, point.y - prev.y);
    prev = point;
  }
  return length;
};

/**
 * The length of an SVG path, for the native draw-in: react-native-svg's getTotalLength can't find
 * the view under the new architecture. Handles M L H V C S Q T Z, absolute and relative; curves are
 * sampled (well under 0.1% off for chart lines and check marks). Arcs throw: draw them another way.
 */
export const pathLength = (d: string): number => {
  const tokens = d.match(/[a-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? [];
  let index = 0;
  let command = '';
  let at: Point = { x: 0, y: 0 };
  let start: Point = at;
  // The last curve's final control, for S (after C or S) and T (after Q or T) reflection.
  let control: (Point & { cubic: boolean }) | null = null;
  let total = 0;

  const isCommand = (token: string | undefined) => token !== undefined && /^[a-z]$/i.test(token);
  const num = () => {
    const token = tokens[index];
    index += 1;
    if (token === undefined || isCommand(token)) {
      throw new Error(`pathLength: "${command}" is missing a number in "${d}"`);
    }
    return Number(token);
  };

  while (index < tokens.length) {
    if (isCommand(tokens[index])) {
      command = tokens[index] ?? '';
      index += 1;
    } else if (command === '' || command.toUpperCase() === 'Z') {
      throw new Error(`pathLength: a number has no command in "${d}"`);
    }
    const origin = command === command.toLowerCase() ? at : { x: 0, y: 0 };
    const point = () => ({ x: num() + origin.x, y: num() + origin.y });
    const reflected = (cubic: boolean) =>
      control?.cubic === cubic ? { x: 2 * at.x - control.x, y: 2 * at.y - control.y } : at;
    let next = at;
    let nextControl: (Point & { cubic: boolean }) | null = null;

    switch (command.toUpperCase()) {
      case 'M':
        at = point();
        start = at;
        // Pairs after a moveto are linetos.
        command = command === 'm' ? 'l' : 'L';
        control = null;
        continue;
      case 'L':
        next = point();
        break;
      case 'H':
        next = { x: num() + origin.x, y: at.y };
        break;
      case 'V':
        next = { x: at.x, y: num() + origin.y };
        break;
      case 'C':
      case 'S': {
        const c1 = command.toUpperCase() === 'C' ? point() : reflected(true);
        const c2 = point();
        next = point();
        total += cubicLength(at, c1, c2, next);
        nextControl = { ...c2, cubic: true };
        break;
      }
      case 'Q':
      case 'T': {
        const q = command.toUpperCase() === 'Q' ? point() : reflected(false);
        next = point();
        // A quadratic is a cubic with both controls two thirds of the way to its one control.
        const c1 = { x: at.x + (2 / 3) * (q.x - at.x), y: at.y + (2 / 3) * (q.y - at.y) };
        const c2 = { x: next.x + (2 / 3) * (q.x - next.x), y: next.y + (2 / 3) * (q.y - next.y) };
        total += cubicLength(at, c1, c2, next);
        nextControl = { ...q, cubic: false };
        break;
      }
      case 'Z':
        next = start;
        break;
      default:
        throw new Error(`pathLength: "${command}" is not supported in "${d}"`);
    }
    if (!['C', 'S', 'Q', 'T'].includes(command.toUpperCase())) {
      total += Math.hypot(next.x - at.x, next.y - at.y);
    }
    at = next;
    control = nextControl;
  }
  return total;
};
