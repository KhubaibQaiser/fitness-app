'use client';

import type { Ref } from 'react';
import type { IntakeDraftSummary } from '@gymos/contracts';
import { formatRelativeTime } from '../../../lib/format/dates';
import { IntakeIcon } from '../components/intake-icon';

export const IntakeDraftRow = ({
  draft,
  isOpening,
  buttonRef,
  onPress,
}: {
  draft: IntakeDraftSummary;
  isOpening: boolean;
  buttonRef: Ref<HTMLButtonElement> | undefined;
  onPress: () => void;
}) => (
  <button ref={buttonRef} type="button" className="dr" aria-busy={isOpening} onClick={onPress}>
    <span className="dn">
      <b>{draft.clientName ?? 'No name yet'}</b>
      <small>
        Step {draft.step} of 5 · saved {formatRelativeTime(draft.updatedAt)}
      </small>
    </span>
    <span className="dc">{isOpening ? 'Opening…' : 'Continue'}</span>
    <IntakeIcon name="next" size={16} stroke={2.4} />
  </button>
);
