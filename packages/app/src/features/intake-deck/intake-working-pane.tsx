'use client';

import { useId } from 'react';
import { GlassDeckSurface } from '@gymos/platform';
import { GdRoll } from '@gymos/ui';
import { IntakeIcon } from './intake-icon';
import { IntakeSafetyLines } from './intake-safety-lines';
import { IntakeWorkingLine } from './intake-working-line';
import type { IntakeModel } from './use-intake-screen';

/** The seven lines stand in a fixed order, so each keeps its node (and its roll) as its words change. */
const LINE_KEYS = ['rest', 'activity', 'hold', 'goal', 'target', 'protein', 'date'] as const;

/**
 * The working (design 5.5), in Tools' results pane (shared 9.34): on the phone pinned at the top, folded, with
 * "Show the working"; from 1024 the right column, always open. The headline, then the seven lines.
 */
export const IntakeWorkingPane = ({ m }: { m: IntakeModel }) => {
  const foldId = useId();
  const headingId = useId();
  const h = m.working.headline;
  const cls = ['res wk', m.stuck ? 'stuck' : '', m.open ? 'open' : ''].filter(Boolean).join(' ');
  return (
    <section aria-labelledby={headingId} className={cls}>
      <GlassDeckSurface depth="mid" radius={28} className="res-in">
        <span className="bk" aria-hidden />
        <h2 id={headingId} className="sr">
          The working
        </h2>
        <span className="top">
          <span className="hero">
            <span className="hm">
              {h.label === null ? null : <span className="hl">{h.label}</span>}
              {h.figure === null ? null : (
                <span className="hn">
                  <GdRoll value={h.figure} ready={m.mounted && !m.reduced} />
                  <small> kcal</small>
                </span>
              )}
              <span className="hsb">{h.line}</span>
            </span>
          </span>
          {m.desktop ? null : (
            <button
              type="button"
              className="more"
              data-press=""
              aria-expanded={m.open}
              aria-controls={foldId}
              aria-label={m.open ? 'Hide the working' : 'Show the working'}
              onClick={m.toggleOpen}
            >
              <span className="turn">
                <IntakeIcon name="down" />
              </span>
            </button>
          )}
        </span>
        <span id={foldId} className="fold">
          <span>
            <span className="rows">
              {m.working.lines.map((line, i) => (
                <IntakeWorkingLine key={LINE_KEYS[i]} m={m} line={line} />
              ))}
            </span>
            <IntakeSafetyLines items={m.safety} />
          </span>
        </span>
      </GlassDeckSurface>
    </section>
  );
};
