'use client';

import { memo } from 'react';
import { GdIcon } from '@gymos/ui';
import type { RecordRow } from '../../../client-page-record';

/**
 * One line of the record (design 5.10): today's rule; a future, owed, weigh-in or plan row, which does not open; or
 * a check-in row, a button with the plate, the chevron and its body (the reason, the note, "Open check-in").
 * Memoed on narrow props, so a pick on the chart redraws only the rows it lights (review of #537, finding 10).
 */
export const ClientPageRecordRow = memo(function ClientPageRecordRow({
  r,
  isOpen,
  lit,
  onRow,
  onRowIn,
  onRowOut,
  onGo,
}: {
  r: RecordRow;
  isOpen: boolean;
  lit: boolean;
  onRow: (id: string) => void;
  onRowIn: (id: string) => void;
  onRowOut: () => void;
  onGo: (href: string) => void;
}) {
  if (r.kind === 'today')
    return (
      <li className="qtoday">
        <i />
        <span>
          {r.date}
          {r.planned === null ? null : <small> · planned by now {r.planned}</small>}
        </span>
      </li>
    );
  if (r.kind !== 'check')
    return (
      <li className={r.kind === 'future' ? 'qfu' : undefined}>
        <span className="qrw">
          <span className="rd">{r.date}</span>
          {r.kind === 'owed' ? null : (
            <span className="rwt">{'weight' in r ? r.weight : null}</span>
          )}
          <span className={r.kind === 'owed' ? 'rv k-over' : 'rv'}>
            {r.kind === 'owed' ? (
              <GdIcon name="clock" use="listStatus" color="currentColor" />
            ) : null}
            {r.kind === 'weigh' ? (
              <GdIcon name="scale" use="listStatus" color="currentColor" />
            ) : null}
            {r.kind === 'plan' ? <GdIcon name="doc" use="listStatus" color="currentColor" /> : null}
            <span>{r.line}</span>
          </span>
          {r.kind === 'owed' ? (
            <button type="button" className="rgo" onClick={() => onGo(r.href)}>
              Start check-in
            </button>
          ) : null}
        </span>
      </li>
    );
  const cls = [isOpen ? 'is-open' : null, lit ? 'lit' : null].filter(Boolean).join(' ');
  return (
    <li
      data-id={r.id}
      className={cls === '' ? undefined : cls}
      onMouseEnter={() => onRowIn(r.id)}
      onMouseLeave={onRowOut}
      onFocus={() => onRowIn(r.id)}
      onBlur={onRowOut}
    >
      <button
        type="button"
        className="qrw"
        aria-expanded={isOpen}
        aria-controls={`qb-${r.id}`}
        onClick={() => onRow(r.id)}
      >
        <span className="rd">{r.date}</span>
        <span className="rwt">{r.weight}</span>
        <span className="rc">{r.change}</span>
        <span className={r.flagged ? 'rv k-flag' : 'rv'}>
          {r.flagged ? <GdIcon name="flag" use="listStatus" color="currentColor" /> : null}
          <span>{r.line}</span>
        </span>
        <span className="rch">
          <GdIcon name="down" color="currentColor" />
        </span>
      </button>
      <section
        id={`qb-${r.id}`}
        className="qrbd"
        aria-label={`Check-in, ${r.date}`}
        aria-hidden={!isOpen}
      >
        <span className="qrbi">
          {r.body.skipped === null ? null : <p>{r.body.skipped}</p>}
          {r.body.reason === null ? null : (
            <p>
              {r.body.reason.map((w, i) =>
                w.b === true ? <b key={i}>{w.t}</b> : <span key={i}>{w.t}</span>,
              )}
            </p>
          )}
          {r.body.note === null ? null : (
            <>
              <p className="nl">
                <GdIcon name="note" use="listStatus" color="currentColor" />
                Your note
              </p>
              <p>{r.body.note}</p>
            </>
          )}
          {r.body.none ? <p className="q">No note was written for this check-in.</p> : null}
          <button
            type="button"
            className="lnk"
            tabIndex={isOpen ? 0 : -1}
            onClick={() => onGo(r.href)}
          >
            Open check-in
            <GdIcon name="rightArrow" use="listStatus" color="currentColor" />
          </button>
        </span>
      </section>
    </li>
  );
});
