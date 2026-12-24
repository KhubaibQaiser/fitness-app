'use client';

import { GlassDeckSurface } from '@gymos/platform';
import { GdButton } from '../../glass-deck/gd-button';
import { choiceTarget } from './intake-pick';
import type { IntakeModel } from './use-intake-screen';

export const IntakeBar = ({ m }: { m: IntakeModel }) => {
  const height = m.desktop ? 56 : 48;
  const label = m.back
    ? 'Back to review'
    : m.step < 5
      ? 'Continue'
      : m.creation.failure === null
        ? 'Create client'
        : 'Try again';
  const showBack = m.step > 1 && !m.back;
  return (
    <span className="bar">
      <GlassDeckSurface depth="mid" tint="g1" radius={26} className="bar-in">
        {showBack ? (
          <span className="a-qb">
            <GdButton
              kind="cancel"
              todayRow
              label="Back"
              disabled={m.isCreating}
              box={{ height, radius: 18, padX: m.desktop ? 28 : 20, type: { size: 15, line: 24 } }}
              onPress={m.goBack}
            />
          </span>
        ) : null}
        <span
          className="a-go"
          ref={choiceTarget((el) => {
            m.goRef.current = el;
          })}
        >
          <GdButton
            kind="primary"
            arrow
            label={label}
            form={{ phase: m.creation.phase, waitingLabel: 'Creating…' }}
            box={{ height, radius: 18 }}
            onPress={m.next}
          />
        </span>
      </GlassDeckSurface>
    </span>
  );
};
