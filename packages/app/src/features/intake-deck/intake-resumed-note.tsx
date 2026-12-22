'use client';

import { IntakeIcon } from './intake-icon';

/** The resumed note (design 5.15): the offline pill's look, open for as long as the resumed draft is on screen. */
export const IntakeResumedNote = ({ saved }: { saved: string | null }) => (
  <span role="status" className={saved === null ? 'rsm' : 'rsm on'}>
    {saved === null ? null : (
      <span>
        <span className="rsmp">
          <IntakeIcon name="clock" size={14} stroke={2.2} />
          <span>Draft resumed, saved {saved}. The signature is taken again at the end.</span>
        </span>
      </span>
    )}
  </span>
);
