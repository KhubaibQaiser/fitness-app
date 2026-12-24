export type PlanDeckOptionEdges = 'tabs' | 'tabs more-l' | 'tabs more-r' | 'tabs more-l more-r';

const PART_PIXEL = 1;

export const planDeckOptionEdges = ({
  scrollLeft,
  scrollWidth,
  clientWidth,
}: Pick<HTMLElement, 'scrollLeft' | 'scrollWidth' | 'clientWidth'>): PlanDeckOptionEdges => {
  const left = scrollLeft > PART_PIXEL;
  const right = scrollWidth - clientWidth - scrollLeft > PART_PIXEL;
  if (left && right) return 'tabs more-l more-r';
  if (left) return 'tabs more-l';
  return right ? 'tabs more-r' : 'tabs';
};
