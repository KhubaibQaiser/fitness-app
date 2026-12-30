import { useState } from 'react';
import { TOOLS_GUIDE_STEPS } from '@gymos/app/features/tools-deck/use-tools-guides';
import { GdAccordion } from '@gymos/app/glass-deck/gd-accordion/gd-accordion';
import { GdWellSection } from '@gymos/app/glass-deck/gd-well-section/gd-well-section';

/** Dev only (N2): Tools' guide steps in the accordion, one open at a time. */
export const PartsAccordion = () => {
  const [step, setStep] = useState<string | null>(null);
  return (
    <GdWellSection icon="note" title="Guides">
      <GdAccordion
        items={TOOLS_GUIDE_STEPS}
        open={step}
        onToggle={(k) => setStep((s) => (s === k ? null : k))}
      />
    </GdWellSection>
  );
};
