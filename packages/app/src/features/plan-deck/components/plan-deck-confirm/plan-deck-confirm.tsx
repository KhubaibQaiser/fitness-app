'use client';

import type { RefObject } from 'react';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdFailureLine } from '../../../../glass-deck/gd-failure-line/gd-failure-line';
import type { GdFailure } from '../../../../glass-deck/gd-failure-line/gd-failure-line-types';
import { gdWebStyle } from '../../../../glass-deck/gd-web-style';
import { usePlanDeckConfirm } from '../../use-plan-deck-confirm';

export const PlanDeckConfirm = ({
  open,
  title,
  line,
  error,
  failure = null,
  busy,
  waits = false,
  moved,
  returnFocus,
  keepLabel,
  actLabel,
  busyLabel,
  onKeep,
  onAct,
}: {
  open: boolean;
  title: string;
  line: string;
  error: string;
  failure?: GdFailure | null;
  busy: boolean;
  waits?: boolean;
  moved: boolean;
  returnFocus?: RefObject<HTMLElement | null>;
  keepLabel: string;
  actLabel: string;
  busyLabel: string;
  onKeep: () => void;
  onAct: () => void;
}) => {
  const d = usePlanDeckConfirm(open, onKeep, returnFocus);
  if (!d.mounted) return null;
  const checking = waits && error === '';
  return (
    <View ref={d.hostRef} style={gdWebStyle({ display: 'contents' })}>
      <View aria-hidden className={d.shown ? 'dl-s on' : 'dl-s'} onPress={onKeep} />
      <GlassDeckSurface depth="near" radius={28} className={d.shown ? 'dlg on' : 'dlg'}>
        <View
          ref={d.ref}
          role="alertdialog"
          aria-modal
          aria-hidden={!open || undefined}
          aria-labelledby={d.titleId}
          aria-describedby={d.lineId}
          tabIndex={-1}
          className="dl-in"
        >
          <h2 id={d.titleId}>{title}</h2>
          {failure === null ? (
            <p id={d.lineId}>{line}</p>
          ) : (
            <GdFailureLine key={failure.attempt} id={d.lineId} failure={failure} place="dialog" />
          )}
          {error === '' ? null : (
            <p className="fe" role="alert">
              {error}
            </p>
          )}
          <View className="dl-b">
            {moved ? null : (
              <button
                ref={d.keep}
                type="button"
                className="act quiet"
                aria-disabled={busy || undefined}
                onClick={onKeep}
              >
                {keepLabel}
              </button>
            )}
            <button
              type="button"
              className={moved ? 'act quiet' : 'act a-no'}
              aria-busy={busy || checking}
              aria-disabled={waits || undefined}
              onClick={onAct}
            >
              {moved
                ? 'Close'
                : busy
                  ? busyLabel
                  : checking
                    ? 'Checking…'
                    : failure === null
                      ? actLabel
                      : 'Try again'}
            </button>
          </View>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
