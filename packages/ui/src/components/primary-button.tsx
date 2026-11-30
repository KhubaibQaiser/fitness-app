'use client';

import { KitButton, type KitButtonProps } from './kit-button';

/** Primary: the brand fill with its on-colour label and a 1px border on light surfaces (O69, F1c). */
export const PrimaryButton = (props: KitButtonProps) => (
  <KitButton
    backgroundColor="actionBg hover:actionBgHover press:actionBgPressed"
    borderColor="actionBorder"
    color="actionFg"
    {...props}
    spinner="actionFg"
  />
);
