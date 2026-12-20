'use client';

import { GdRoll } from '@gymos/ui';
import { intakeStepName } from './intake-values';
import type { WorkingLine } from './intake-working';
import type { IntakeModel } from './use-intake-screen';

const DASH = '—';

/**
 * One line of the working (design 5.5): a button back to the step that sets it once that step was reached,
 * otherwise `aria-disabled`. Its spoken name says the figure, the small line and where it goes (14.2 item 6).
 */
export const IntakeWorkingLine = ({ m, line }: { m: IntakeModel; line: WorkingLine }) => {
  const off = line.step > m.reached;
  const said = line.figure === null ? line.small : `${line.figure}, ${line.small}`;
  const cls = [
    'lr wr',
    line.total ? 'sum' : '',
    line.current ? 'cur' : '',
    line.low ? 'low' : '',
    line.figure === null ? 'wait' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      type="button"
      data-press=""
      className={cls}
      aria-disabled={off || undefined}
      aria-label={`${line.name}: ${said}.${off ? '' : ` Go to ${intakeStepName(line.step)}`}`}
      onClick={() => {
        if (!off) m.goTo(line.step);
      }}
    >
      <span>
        <b>{line.name}</b>
        <small>{line.small}</small>
      </span>
      <em>
        <GdRoll value={line.figure ?? DASH} ready={m.mounted && !m.reduced} />
      </em>
    </button>
  );
};
