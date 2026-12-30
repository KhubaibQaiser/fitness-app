'use client';

import { KitButton, type KitButtonProps } from './kit-button/kit-button';
import { useStateLayer } from './use-state-layer';

/** The spec's destructive button: the danger fill and border; the fill darkens 12% hovered, 24% pressed. */
export const DangerButton = (props: KitButtonProps) => {
  const layer = useStateLayer();
  return (
    <KitButton
      backgroundColor={`statusDangerSolid hover:${layer.dangerHover} press:${layer.dangerPress}`}
      borderColor="statusDangerBorder"
      color="statusDangerOnSolid"
      {...props}
      spinner="statusDangerOnSolid"
    />
  );
};
