'use client';

import { useToolsMotion } from './components/use-tools-motion';
import { useToolsGuides } from './use-tools-guides';
import { useToolsScreen } from './use-tools-screen';

/** The Tools screen's model, its motion and its guides panel, for the screen to draw. */
export const useToolsDeck = () => {
  const m = useToolsScreen();
  const motion = useToolsMotion({
    ready: m.mounted && !m.loading,
    calc: m.calc,
    desktop: m.desktop,
    failed: m.failed,
    reduced: m.reduced,
  });
  const guides = useToolsGuides(m.calc);
  return { m, motion, guides };
};
