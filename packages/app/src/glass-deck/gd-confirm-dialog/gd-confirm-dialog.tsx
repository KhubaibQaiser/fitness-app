'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdFailureLine } from '../gd-failure-line/gd-failure-line';
import type { GdFailure } from '../gd-failure-line/gd-failure-line-types';
import { gdWebStyle } from '../gd-web-style';
import { GD_CONFIRM_DIALOG_STYLE_HREF, gdConfirmDialogWebCss } from './gd-confirm-dialog-web-css';
import { useGdConfirmDialog } from './use-gd-confirm-dialog';

export const GdConfirmDialog = ({
  open,
  calm = false,
  keepOff = false,
  title,
  line,
  failure = null,
  keepLabel,
  dropLabel,
  onKeep,
  onDrop,
}: {
  open: boolean;
  calm?: boolean;
  keepOff?: boolean;
  title: string;
  line: string;
  failure?: GdFailure | null;
  keepLabel: string;
  dropLabel: string;
  onKeep: () => void;
  onDrop: () => void;
}) => {
  const d = useGdConfirmDialog(open, onKeep);
  if (!d.mounted) return null;
  const on = d.shown ? ' on' : '';
  return (
    <View ref={d.hostRef} style={gdWebStyle({ display: 'contents' })}>
      <style href={GD_CONFIRM_DIALOG_STYLE_HREF} precedence="default">
        {gdConfirmDialogWebCss()}
      </style>
      <View aria-hidden className={`gd-ask-s${on}`} onPress={onKeep} />
      <GlassDeckSurface depth="near" radius={28} className={`gd-ask${on}`}>
        <View
          ref={d.ref}
          role="alertdialog"
          aria-modal
          aria-labelledby={d.titleId}
          aria-describedby={d.lineId}
          tabIndex={-1}
          className="gd-ask-in"
        >
          <h2 id={d.titleId}>{title}</h2>
          {failure === null ? (
            <p id={d.lineId} aria-live="polite">
              {line}
            </p>
          ) : (
            <GdFailureLine key={failure.attempt} id={d.lineId} failure={failure} place="dialog" />
          )}
          <span className="gd-ask-b">
            <button
              ref={d.keepRef}
              type="button"
              className="keep"
              aria-disabled={keepOff || undefined}
              onClick={onKeep}
            >
              {keepLabel}
            </button>
            <button
              type="button"
              className={calm ? 'gd-ask-go' : 'drop'}
              aria-busy={keepOff || undefined}
              onClick={onDrop}
            >
              {dropLabel}
            </button>
          </span>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
