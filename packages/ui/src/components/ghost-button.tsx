'use client';

import { KitButton, type KitButtonProps } from './kit-button/kit-button';
import { useStateLayer } from './use-state-layer';

/** Ghost: transparent, an `fg.primary` label and the neutral state layer, never brand text (O66). */
export const GhostButton = (props: KitButtonProps) => {
  const layer = useStateLayer();
  return (
    <KitButton
      backgroundColor={`transparent hover:${layer.hover} press:${layer.press}`}
      borderColor="transparent"
      color="fgPrimary"
      {...props}
      spinner="fgPrimary"
    />
  );
};
