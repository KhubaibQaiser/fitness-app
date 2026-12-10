'use client';

import { GdWellSection } from '../../glass-deck/gd-well-section';
import type { RailRow } from './client-page-journey';

/** Journey's side well, "The path" (design 5.8, shared 9.27's dated rail): passed points solid, today the lens dot, the rest hollow. */
export const ClientPageRail = ({ rows }: { rows: readonly RailRow[] }) => (
  <GdWellSection icon="path" title="The path">
    <ol className="tl">
      {rows.map((r) => (
        <li key={r.key} className={r.kind === 'past' ? undefined : r.kind === 'now' ? 'now' : 'fu'}>
          <time>{r.date}</time>
          <p>
            {r.line.map((p, i) =>
              p.bold === true ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>,
            )}
            {r.more === undefined ? null : (
              <>
                <br />
                <span className="q">{r.more}</span>
              </>
            )}
          </p>
        </li>
      ))}
    </ol>
  </GdWellSection>
);
