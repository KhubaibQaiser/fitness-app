'use client';

import { GdSegmented } from '../../glass-deck/gd-segmented';
import { INTAKE_STEPS, type IntakeStep } from './intake-values';
import type { IntakeModel } from './use-intake-screen';

const STEPS = [1, 2, 3, 4, 5] as const satisfies readonly IntakeStep[];

/**
 * The step control, from 1024 (design 5.3; O463: the shared choice control at its shared size): five steps, the
 * current one marked `aria-current="step"`, a finished one with its check, one not reached dimmed and
 * `aria-disabled`. A reached step is a way back, and forward again.
 */
export const IntakeStepControl = ({ m }: { m: IntakeModel }) => (
  <nav aria-label="Steps" className="steps">
    <GdSegmented
      variant="section"
      semantics="step"
      label="Steps"
      buttonPadX={14}
      labelSize={14}
      value={String(m.step)}
      items={STEPS.map((n) => {
        const info = INTAKE_STEPS[n - 1];
        const done = n < m.reached || (n === 5 && m.creation.isSigned);
        return {
          id: String(n),
          label: info?.short ?? '',
          name: `${info?.name ?? ''}${done ? ', done' : ''}`,
          done,
          disabled: n > m.reached,
        };
      })}
      onChange={(id) => {
        const n = STEPS.find((s) => String(s) === id);
        if (n !== undefined && n <= m.reached) m.goTo(n);
      }}
    />
  </nav>
);
