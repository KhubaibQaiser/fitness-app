'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdFailureLine } from '../../../../glass-deck/gd-failure-line/gd-failure-line';
import { gdWebStyle } from '../../../../glass-deck/gd-web-style';
import { intakeCalled, type IntakeStep } from '../../intake-values';
import { useIntakeCloseDialog } from '../../use-intake-close-dialog';
import type { IntakeLeave } from '../../use-intake-leave';

export const IntakeCloseDialog = ({
  leaving,
  name,
  step,
  isSigned,
}: {
  leaving: IntakeLeave;
  name: string;
  step: IntakeStep;
  isSigned: boolean;
}) => {
  const d = useIntakeCloseDialog(leaving);
  if (!d.mounted) return null;
  return (
    <View ref={d.hostRef} style={gdWebStyle({ display: 'contents' })}>
      <View aria-hidden className={d.shown ? 'ask-s on' : 'ask-s'} onPress={leaving.stay} />
      <GlassDeckSurface depth="near" radius={28} className={d.shown ? 'ask on' : 'ask'}>
        <View
          ref={d.ref}
          role="alertdialog"
          aria-modal
          aria-labelledby={d.titleId}
          aria-describedby={d.lineId}
          tabIndex={-1}
          className="ask-in"
        >
          <h2 id={d.titleId} className="ask-t">
            Keep this draft?
          </h2>
          {leaving.failure === null ? (
            <p id={d.lineId} className="ask-p">
              {`${intakeCalled(name)} is at step ${step} of 5. A draft waits under New client for 30 days.${isSigned ? ' The signature is not kept.' : ''}`}
            </p>
          ) : (
            <GdFailureLine
              key={leaving.failure.attempt}
              id={d.lineId}
              failure={leaving.failure}
              place="dialog"
            />
          )}
          <span className="ask-b">
            <button
              ref={leaving.keepRef}
              type="button"
              className="keep"
              data-press=""
              aria-busy={leaving.busy === 'keep'}
              aria-disabled={leaving.busy === 'discard'}
              onClick={leaving.keep}
            >
              {leaving.failure?.act === 'keep' ? 'Try again' : 'Keep draft'}
            </button>
            <button
              type="button"
              className="drop"
              data-press=""
              aria-busy={leaving.busy === 'discard'}
              aria-disabled={leaving.busy === 'keep'}
              onClick={leaving.discard}
            >
              {leaving.busy === 'discard'
                ? 'Discarding…'
                : leaving.failure?.act === 'discard'
                  ? 'Try again'
                  : 'Discard draft'}
            </button>
          </span>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
