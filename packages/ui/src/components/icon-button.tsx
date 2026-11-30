'use client';

import type { ComponentProps } from 'react';
import { IconFace } from './icon-button-face';
import { useStateLayer } from './use-state-layer';

/** The icon-only button: 44 px, named by `aria-label`, with the `fg.primary` state layer (O66). */
export const IconButton = (props: ComponentProps<typeof IconFace>) => {
  const layer = useStateLayer();
  return (
    <IconFace
      backgroundColor={
        props.active ? 'actionWash' : `transparent hover:${layer.hover} press:${layer.press}`
      }
      {...props}
    />
  );
};
