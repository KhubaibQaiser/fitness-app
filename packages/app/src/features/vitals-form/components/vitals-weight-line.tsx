'use client';

import { GdIcon, GdRoll } from '@gymos/ui';
import { formatWeekdayDate } from '../../../lib/format/dates';
import type { VitalsForm } from '../use-vitals-form';

export const VitalsWeightLine = ({ m, id }: { m: VitalsForm; id: string }) => {
  const { kind, figure } = m.weightLine;
  const day = m.last.weight === undefined ? '' : formatWeekdayDate(m.last.weight.day);
  if (kind === 'none') return null;
  if (kind === 'odd')
    return (
      <p id={id} className="hlp c msg-in">
        <span className="ic">
          <GdIcon name="alert" use="kind" color="currentColor" />
        </span>
        <span>
          <b>{figure}</b> since {day}. Check the number.
        </span>
      </p>
    );
  return (
    <p id={id} className="hlp">
      {kind === 'first' ? 'The first weight on file.' : null}
      {kind === 'last' ? (
        <>
          Last: <b>{figure}</b> on {day}.
        </>
      ) : null}
      {kind === 'same' ? (
        <>
          <b>No change</b> since {day}
        </>
      ) : null}
      {kind === 'change' ? (
        <>
          <b>
            <GdRoll value={figure} ready={!m.form.reduced} />
          </b>{' '}
          since {day}
        </>
      ) : null}
    </p>
  );
};
