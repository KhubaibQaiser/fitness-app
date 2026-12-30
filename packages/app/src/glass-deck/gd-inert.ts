/** Elements some sheet holds inert: how many sheets hold each, and whether it was inert before the first did. */
const claims = new Map<Element, { count: number; was: unknown }>();

const inertOf = (element: Element): unknown => Reflect.get(element, 'inert');

/**
 * Web: makes everything behind `host` inert, as the open sheet needs (shared 9.6, 12): at every level from `host` up
 * to `root` (the body), each sibling off the path. That reaches the dock and the shell whatever the screen is, and
 * leaves the sheet's own branch alone. Several sheets may hold the same element; it stays inert until the last lets
 * go, and one that was inert before the first claim stays so. Returns the release, which does nothing twice.
 */
export const gdInertClaim = (host: HTMLElement, root: HTMLElement): (() => void) => {
  const mine: Element[] = [];
  for (let node: HTMLElement = host; node !== root;) {
    const parent = node.parentElement;
    if (parent === null) throw new Error('gdInertClaim: the sheet is not inside the root');
    for (const sibling of Array.from(parent.children)) {
      if (sibling === node || sibling.matches('[aria-live]')) continue;
      const held = claims.get(sibling) ?? { count: 0, was: inertOf(sibling) };
      held.count += 1;
      claims.set(sibling, held);
      Object.assign(sibling, { inert: true });
      mine.push(sibling);
    }
    node = parent;
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    for (const el of mine) {
      const held = claims.get(el);
      if (held === undefined) continue;
      held.count -= 1;
      if (held.count > 0) continue;
      claims.delete(el);
      Object.assign(el, { inert: held.was });
    }
  };
};
