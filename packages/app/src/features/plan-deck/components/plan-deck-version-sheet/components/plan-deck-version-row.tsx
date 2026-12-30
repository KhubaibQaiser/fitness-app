import { GdIcon } from '@gymos/ui';
import type { PlanDeckVersionRow as Row } from '../../../plan-deck-view';
import { PlanDeckChip } from '../../plan-deck-chip';

export const PlanDeckVersionRow = ({ r, onOpen }: { r: Row; onOpen: (key: string) => void }) => {
  const words = (
    <>
      <b>
        {r.name}
        {r.chip === null ? null : <PlanDeckChip chip={r.chip} />}
      </b>
      <span>{r.line}</span>
    </>
  );
  if (r.hint === undefined) return <li className={r.draft ? 'vr dis' : 'vr'}>{words}</li>;
  return (
    <li>
      <button type="button" className="vr" aria-haspopup="dialog" onClick={() => onOpen(r.key)}>
        {words}
        <GdIcon name="rightArrow" use="addNote" color="currentColor" />
      </button>
    </li>
  );
};
