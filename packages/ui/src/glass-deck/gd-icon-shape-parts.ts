export type GdShape =
  { kind: 'path'; d: string } | { kind: 'circle'; cx: number; cy: number; r: number };

const attr = (attrs: string, name: string): string => {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs);
  if (m?.[1] === undefined) throw new Error(`gd icon: missing ${name} in <${attrs}>`);
  return m[1];
};

/** The doc's markup (`<circle .../><path .../>`) into drawable shapes. Throws on any other element. */
export const parseGdShapes = (markup: string): GdShape[] => {
  const shapes: GdShape[] = [];
  const re = /<(\w+)\s([^>]*?)\/>/g;
  let consumed = 0;
  for (let m = re.exec(markup); m !== null; m = re.exec(markup)) {
    const [whole, tag, attrs] = m;
    if (tag === undefined || attrs === undefined) continue;
    consumed += whole.length;
    if (tag === 'path') shapes.push({ kind: 'path', d: attr(attrs, 'd') });
    else if (tag === 'circle')
      shapes.push({
        kind: 'circle',
        cx: Number(attr(attrs, 'cx')),
        cy: Number(attr(attrs, 'cy')),
        r: Number(attr(attrs, 'r')),
      });
    else throw new Error(`gd icon: unsupported element <${tag}>`);
  }
  if (consumed !== markup.length) throw new Error(`gd icon: could not read all of ${markup}`);
  return shapes;
};
