'use client';

import { GdIcon } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import type { HistoryRow } from './client-page-history';

/**
 * History's main region (design 5.10): the check-ins well, a row per check-in that opens it (the form for an owed
 * one), or the in-flow empty note.
 */
export const ClientPageHistoryMain = ({
  rows,
  empty,
  onGo,
}: {
  rows: readonly HistoryRow[];
  empty: string;
  onGo: (href: string) => void;
}) =>
  rows.length === 0 ? (
    <GdEmptyNote inFlow icon="clock" title="No check-ins yet" line={empty} />
  ) : (
    <section className="well flat" aria-label="Check-ins">
      <ul className="hi">
        {rows.map((r) => (
          <li key={r.key}>
            <button type="button" className="hb" onClick={() => onGo(r.href)}>
              <span className="t">{r.date}</span>
              <span className="w">
                {r.weight}
                {r.change === null ? null : <em>{r.change}</em>}
              </span>
              <span className="v" data-c={r.tone ?? undefined}>
                {r.icon === null ? null : (
                  <GdIcon name={r.icon} use="listStatus" color="currentColor" />
                )}
                <span>{r.state}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
