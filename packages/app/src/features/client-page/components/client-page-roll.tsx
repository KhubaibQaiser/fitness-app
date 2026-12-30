'use client';

import { useClientPageRoll } from '../use-client-page-roll';

/** The rolling caption (shared 10.4): the new words in the flow set the box; the old ones leave over them. */
export const ClientPageRoll = ({ text }: { text: string }) => {
  const r = useClientPageRoll(text);
  return (
    <span className="roll">
      <span key={r.n} className={r.n === 0 ? undefined : 'r-in'}>
        {r.text}
      </span>
      {r.old === null ? null : (
        <span key={`o${r.n}`} className="r-out" aria-hidden onAnimationEnd={r.gone}>
          {r.old}
        </span>
      )}
    </span>
  );
};
