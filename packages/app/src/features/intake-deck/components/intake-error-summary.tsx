'use client';

import type { IntakeModel } from '../use-intake-screen';
import { IntakeIcon } from './intake-icon';

export const IntakeErrorSummary = ({ m }: { m: IntakeModel }) => {
  const { summary } = m.creation;
  if (summary === null) return null;
  return (
    <span ref={m.noticeRef} role="alert" tabIndex={-1} className="alert">
      <IntakeIcon name="warn" size={16} stroke={2.2} />
      <span>
        <b>{summary.title}</b>
        {summary.lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </span>
    </span>
  );
};
