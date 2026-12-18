/**
 * The weave under the client page's Progress plot (client page design.md 5.8, `.qweave`): the completed check-ins'
 * places and the skipped ones' in percent of the plot's width, and today's place while a check-in is overdue.
 */
export type GdWeave = {
  nodes: readonly number[];
  gaps: readonly number[];
  tail: number | null;
};

/** The weave's view box is `0 0 100 14`, its threads meet at y 7 and bow to -1 and 15. */
export const GD_WEAVE = { height: 14, gap: 6, mid: 7, over: -1, under: 15 } as const;

const f = (v: number) => v.toFixed(2);

/**
 * The two threads (`a` in `ink`, `b` in `ink-2`) and the faint flat line, as the file's `weave()`: between two
 * neighbouring completed check-ins the threads swap over and under, a skipped check-in between them is one flat
 * line, and an overdue check-in draws a flat line from the last to today. Null when there is nothing to draw.
 */
export const gdWeavePaths = ({
  nodes,
  gaps,
  tail,
}: GdWeave): { a: string; b: string; faint: string } | null => {
  const { mid, over, under } = GD_WEAVE;
  let a = '';
  let b = '';
  let faint = '';
  for (const [i, x1] of nodes.slice(1).entries()) {
    const x0 = nodes[i];
    if (x0 === undefined) throw new Error('gdWeavePaths: a span with no start');
    if (gaps.some((g) => g > x0 && g < x1)) {
      faint += `M${f(x0)} ${mid}L${f(x1)} ${mid}`;
      continue;
    }
    const m = f((x0 + x1) / 2);
    const [ca, cb] = i % 2 === 0 ? [over, under] : [under, over];
    a += `M${f(x0)} ${mid}Q${m} ${ca} ${f(x1)} ${mid}`;
    b += `M${f(x0)} ${mid}Q${m} ${cb} ${f(x1)} ${mid}`;
  }
  const last = nodes[nodes.length - 1];
  if (tail !== null && last !== undefined) faint += `M${f(last)} ${mid}L${f(tail)} ${mid}`;
  return nodes.length < 2 && faint === '' ? null : { a, b, faint };
};
