'use client';

import { GlassDeckSurface } from '@gymos/platform';
import { GdButton } from '../../glass-deck/gd-button';
import type { IntakeModel } from './use-intake-screen';

/**
 * The action bar (design 5.17, shared 9.44): the dock's material where the dock sits on the phone, a block after
 * the form on desktop. Back (not on step 1, nor while editing from the review) and the screen's one primary, which
 * is never disabled. Create arrives with its own pull request.
 */
export const IntakeBar = ({ m }: { m: IntakeModel }) => {
  const height = m.desktop ? 56 : 48;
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
              box={{ height, radius: 18, padX: m.desktop ? 28 : 20, type: { size: 15, line: 24 } }}
              onPress={m.goBack}
            />
          </span>
        ) : null}
        <span className="a-go">
          <GdButton
            kind="primary"
            arrow
            label={m.back ? 'Back to review' : m.step === 5 ? 'Create client' : 'Continue'}
            box={{ height, radius: 18 }}
            onPress={m.next}
          />
        </span>
      </GlassDeckSurface>
    </span>
  );
};
