'use client';

import { KitButton, type KitButtonProps } from './kit-button/kit-button';
import { ROW_CONTROL_BORDER } from './row-styles';
import { useStateLayer } from './use-state-layer';

/** The spec's secondary button: transparent, the control border and the `fg.primary` state layer (O66). */
export const OutlineButton = (props: KitButtonProps) => {
  const layer = useStateLayer();
  return (
    <KitButton
      backgroundColor={`transparent hover:${layer.hover} press:${layer.press}`}
      borderColor={ROW_CONTROL_BORDER}
      color="fgPrimary"
      {...props}
      spinner="fgPrimary"
    />
  );
};
