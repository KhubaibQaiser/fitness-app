'use client';

import { IntakeIcon } from './intake-icon';
import { INTAKE_STEPS, type IntakeStep } from './intake-values';
import type { IntakeModel } from './use-intake-screen';
import { useIntakeThumb } from './use-intake-thumb';

const STEPS = [1, 2, 3, 4, 5] as const satisfies readonly IntakeStep[];

/**
 * The step control, from 1024 (design 5.3): five buttons on the section control's phone track, the current one
 * under the thumb and marked `aria-current="step"` (14.2 item 11), a finished one with its check, one not reached
 * dimmed and `aria-disabled`. A reached step is a way back, and forward again.
 */
export const IntakeStepControl = ({ m }: { m: IntakeModel }) => {
  const done = (n: IntakeStep) => n < m.reached;
  const thumb = useIntakeThumb(m.step - 1, STEPS.map((n) => String(done(n))).join(''));
  return (
    <nav ref={thumb.track} aria-label="Steps" className="steps seg ch">
      <span className="thumb" style={thumb.style} aria-hidden />
      {STEPS.map((n) => {
        const info = INTAKE_STEPS[n - 1];
        const off = n > m.reached;
        return (
          <button
            key={n}
            type="button"
            data-press=""
            aria-current={n === m.step ? 'step' : undefined}
            aria-disabled={off || undefined}
            aria-label={`${info?.name ?? ''}${done(n) ? ', done' : ''}`}
            onClick={() => {
              if (!off) m.goTo(n);
            }}
          >
            {done(n) ? <IntakeIcon name="check" size={14} stroke={2.6} /> : null}
            {info?.short}
          </button>
        );
      })}
    </nav>
  );
};
