import { MealInstructionsScreen } from '@gymos/app/features/settings/meal-instructions/meal-instructions';
import { CanvasPanel } from '../../../../src/coach-shell/canvas-panel';

/**
 * The meal naming editor, pushed from Account's "Meal naming instructions" row (Account 5.15, plan Q11). Not
 * rebuilt yet, so it stands on the canvas panel above the dock (9.33 "On native", O409). expo-router 58 has no
 * per-screen `layout`, so the route wraps its own panel.
 */
export default function MealPlannerPage() {
  return (
    <CanvasPanel>
      <MealInstructionsScreen />
    </CanvasPanel>
  );
}
