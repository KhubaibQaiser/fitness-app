/**
 * The DOM parts of one card that the drag, the turn, the throw and the done moment move directly
 * (web). The stack keeps one entry per card it draws.
 */
export type CardParts = {
  card: HTMLElement;
  face: HTMLElement;
  sideA: HTMLElement;
  sideB: HTMLElement;
  shadow: HTMLElement;
  lift: HTMLElement;
  glintA: HTMLElement;
  glintB: HTMLElement;
  act: HTMLElement;
  skip: HTMLElement;
};

export type CardRegistry = Map<string, CardParts>;

/** The id of the card a DOM node sits in, or null. */
export const cardIdOf = (registry: CardRegistry, node: unknown): string | null => {
  if (!(node instanceof Node)) return null;
  for (const [id, parts] of registry) if (parts.card.contains(node)) return id;
  return null;
};

/** The face's current drag offset, read back from its transform's custom values. */
export const faceOffset = (face: HTMLElement): { x: number; y: number } => ({
  x: Number(face.dataset.x ?? 0),
  y: Number(face.dataset.y ?? 0),
});

/** Moves the face: translate, rotate, scale (the drag, the throw and the flight all write here). */
export const placeFace = (face: HTMLElement, x: number, y: number, r: number, s: number) => {
  face.dataset.x = String(x);
  face.dataset.y = String(y);
  face.style.transform = `translate3d(${x}px,${y}px,0) rotate(${r}deg) scale(${s})`;
};
