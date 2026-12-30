'use client';

import type { IntakeModel } from '../use-intake-screen';
import { IntakeIcon } from './intake-icon';

export const IntakeCreateFailed = ({ m }: { m: IntakeModel }) => {
  const { failure } = m.creation;
  if (failure === null) return null;
  return (
    <span ref={m.noticeRef} className="alert foot">
      <IntakeIcon name="warn" size={16} stroke={2.2} />
      <span>
        <b>{failure.title}</b>
        {failure.line}
      </span>
    </span>
  );
};
