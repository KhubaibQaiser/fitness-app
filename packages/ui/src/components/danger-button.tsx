'use client';

import { useTheme } from 'tamagui';
import { KitButton, type KitButtonProps } from './kit-button';
import { darken } from './use-state-layer';

/** The spec's destructive button: the danger fill and border; the fill darkens 12% hovered, 24% pressed. */
export const DangerButton = (props: KitButtonProps) => {
  const solid = String(useTheme().statusDangerSolid?.val);
  return (
    <KitButton
      backgroundColor={`statusDangerSolid hover:${darken(solid, 0.12)} press:${darken(solid, 0.24)}`}
      borderColor="statusDangerBorder"
      color="statusDangerOnSolid"
      {...props}
      spinner="statusDangerOnSolid"
    />
  );
};
