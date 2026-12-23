'use client';

import { createElement, useId } from 'react';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { IntakeFieldError } from './intake-field-error';
import type { IntakeModel } from './use-intake-screen';
import { useIntakeSignature } from './use-intake-signature';

export const IntakeSignature = ({ m }: { m: IntakeModel }) => {
  const { canvasProps, clear } = useIntakeSignature(m);
  const lineId = useId();
  const [first = ''] = m.values.name.trim().split(/\s+/);
  const error = m.errors.signature;
  return (
    <GdWellSection
      icon="edit"
      title="Signature"
      required
      action={
        <button type="button" className="tb" data-press="" onClick={clear}>
          Clear
        </button>
      }
    >
      <span className="f">
        <span
          ref={m.target('signature')}
          role="img"
          tabIndex={0}
          aria-label="Signature pad. The client signs here with a finger or the mouse."
          aria-describedby={lineId}
          className={error === undefined ? 'sig' : 'sig bad'}
        >
          {createElement('canvas', canvasProps)}
          <span className="who-signs">{first || 'the client'} signs here</span>
        </span>
        <IntakeFieldError id={lineId} error={error} />
      </span>
    </GdWellSection>
  );
};
