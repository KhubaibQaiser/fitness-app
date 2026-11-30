import { gramsFromText, stepGrams } from './grams-stepper-math';

export type KitHaptic = 'select' | 'step' | 'bound';

/** The stepper's presses: both buttons always work; at a bound the press only gives the bound tick. */
export const useGramsStepper = ({
  value,
  onChangeText,
  min,
  max,
  onHaptic,
}: {
  value: string;
  onChangeText: (text: string) => void;
  min: number;
  max: number;
  onHaptic: ((event: KitHaptic) => void) | undefined;
}) => {
  const press = (direction: 1 | -1) => {
    const { grams, haptic } = stepGrams(gramsFromText(value), direction, min, max);
    onHaptic?.(haptic);
    onChangeText(String(grams));
  };
  const atMin = value.trim() !== '' && gramsFromText(value) <= min;
  return { decrease: () => press(-1), increase: () => press(1), atMin };
};
