import { useState } from 'react';

/**
 * Which parts of a narrow queue row fade in (O142): only what a repaint newly shows on a row that became
 * the lead. First paint draws at once. A reason already on screen (a safety row turning lead) keeps its
 * element, so it neither re-mounts nor fades again; only the lead's action fades in.
 */
export const useQueueRowFade = (reasonShown: boolean, lead: boolean) => {
  const [seen, setSeen] = useState({ reasonShown, lead, reason: false, action: false });
  // React's adjust-on-change pattern: the repaint that changes the emphasis decides what fades.
  if (seen.reasonShown !== reasonShown || seen.lead !== lead)
    setSeen({
      reasonShown,
      lead,
      reason: reasonShown && (seen.reasonShown ? seen.reason : lead),
      action: lead && !seen.lead,
    });
  return seen;
};
