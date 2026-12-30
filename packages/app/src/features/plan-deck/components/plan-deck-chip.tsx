import type { PlanDeckVersionRow } from '../plan-deck-view';

const CHIP_CLASS = { live: 'chip', flag: 'chip flg', draft: 'chip off' } as const;

export const PlanDeckChip = ({ chip }: { chip: NonNullable<PlanDeckVersionRow['chip']> }) => (
  <i className={CHIP_CLASS[chip.tone]}>
    <i />
    {chip.label}
  </i>
);
