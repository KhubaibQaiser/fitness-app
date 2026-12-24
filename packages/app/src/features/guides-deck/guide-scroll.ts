export type GuideTop = { id: string; top: number };

export const guideCurrent = (
  sections: readonly GuideTop[],
  line: number,
  atEnd: boolean,
): string | undefined =>
  atEnd ? sections.at(-1)?.id : (sections.findLast((s) => s.top <= line) ?? sections[0])?.id;

const DESKTOP_GAP = 16;
const PHONE_GAP = 12;

type LaidOut = { offsetTop: number; offsetParent: unknown };

const isLaidOut = (node: unknown): node is LaidOut =>
  typeof node === 'object' && node !== null && 'offsetTop' in node && 'offsetParent' in node;

export const guideLayoutTop = (el: LaidOut): number =>
  el.offsetTop + (isLaidOut(el.offsetParent) ? guideLayoutTop(el.offsetParent) : 0);

export const guideJumpTop = ({
  sectionTop,
  scrollerTop,
  paneHeight,
}: {
  sectionTop: number;
  scrollerTop: number;
  paneHeight: number | null;
}): number =>
  Math.max(
    0,
    sectionTop - scrollerTop - (paneHeight === null ? DESKTOP_GAP : paneHeight + PHONE_GAP),
  );
