import { gdVar } from '@gymos/ui';

const T = '[data-gd-turn]:focus-visible';
const CSS = `${T}{outline:none}${T}>*{outline:2px solid ${gdVar('focus')};outline-offset:2px}`;

export const TodayTurnRing = () => (
  <style href="gd-turn" precedence="default">
    {CSS}
  </style>
);
