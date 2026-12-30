'use client';

import { createElement, useId } from 'react';
import { INTAKE_CONSENT_TEXT } from '@gymos/core';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import type { IntakeModel } from '../../use-intake-screen';
import { useIntakeSignature } from '../../use-intake-signature';
import { IntakeFieldError } from '../intake-field-error';

type SignatureModel = Pick<IntakeModel, 'values' | 'errors' | 'target'> &
  Parameters<typeof useIntakeSignature>[0];

export const IntakeSignature = ({ m }: { m: SignatureModel }) => {
  const { canvasProps, clear } = useIntakeSignature(m);
  const consentId = useId();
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
      <p id={consentId} className="consent">
        {INTAKE_CONSENT_TEXT}
      </p>
      <span className="f">
        <span
          ref={m.target('signature')}
          role="img"
          tabIndex={0}
          aria-label="Signature pad. The client signs here with a finger or the mouse."
          aria-describedby={`${consentId} ${lineId}`}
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
