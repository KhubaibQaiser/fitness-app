'use client';

import { useRef, useState } from 'react';
import { OVERVIEW_STEPS } from '../nutrition-criteria/overview-steps';
import { useAppRouter } from '../shell/use-app-router';
import type { ToolsCalc } from './use-tools-screen';

/** The small line under each step's title (Tools 5.12: the file's, or the shipped wording where it differs). */
const SMALL: Record<(typeof OVERVIEW_STEPS)[number]['key'], string> = {
  vitals: 'Weight, height, age, sex and activity',
  bmr: 'Mifflin–St Jeor',
  tdee: 'BMR × activity',
  goal: 'The goal and its pace',
  macros: 'Protein and fat first',
};

/** The step the panel opens on for the calculator in use; BMI has none (open point 2). */
const STEP_FOR: Record<ToolsCalc, string | null> = { tdee: 'tdee', bmi: null, macros: 'macros' };

export const TOOLS_GUIDE_STEPS = OVERVIEW_STEPS.map((s) => ({
  key: s.key,
  title: s.title,
  small: SMALL[s.key],
  body: s.detail,
}));

/**
 * The guides panel (Tools 5.11): open or closed, the open step (one at a time), where focus goes on opening (the
 * open step's header, else the close button, the sheet's first control), and the link rows, which close the
 * panel and open their screen.
 */
export const useToolsGuides = (calc: ToolsCalc) => {
  const router = useAppRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const openHeader = useRef<HTMLButtonElement>(null);
  // The open step's header, else the close button (5.11).
  const firstFocus = useRef({
    focus: () =>
      (
        openHeader.current ??
        document.querySelector<HTMLElement>('[role=dialog] [aria-label="Close guides"]')
      )?.focus(),
  });
  return {
    firstFocus,
    open,
    step,
    openHeader,
    show: () => {
      openHeader.current = null;
      setStep(STEP_FOR[calc]);
      setOpen(true);
    },
    hide: () => setOpen(false),
    toggle: (key: string) => setStep((s) => (s === key ? null : key)),
    go: (href: string) => {
      setOpen(false);
      router.push(href);
    },
  };
};
