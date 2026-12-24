'use client';

import { useState } from 'react';
import { GdIcon } from '@gymos/ui';

export const VitalsOlderNote = ({ words }: { words: string | null }) => {
  const [kept, setKept] = useState(words);
  if (words !== null && words !== kept) setKept(words);
  return (
    <span className={words === null ? 'slot' : 'slot on'}>
      <span>
        <span className="note">
          <span className="ic">
            <GdIcon name="clock" color="currentColor" />
          </span>
          <span>{kept}</span>
        </span>
      </span>
    </span>
  );
};
