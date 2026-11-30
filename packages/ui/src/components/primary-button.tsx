'use client';

import { styled } from 'tamagui';
import { ButtonFace, KitButton, type KitButtonProps } from './kit-button';

/** Primary: the brand fill with its on-colour label and a 1px border on light surfaces (O69, F1c). */
export const PrimaryButtonFace = styled(ButtonFace, {
  name: 'PrimaryButton',
  backgroundColor: 'actionBg hover:actionBgHover press:actionBgPressed',
  borderWidth: 1,
  borderColor: 'actionBorder',
  color: 'actionFg',
});

export const PrimaryButton = (props: KitButtonProps) => (
  <KitButton {...props} face={PrimaryButtonFace} spinner="actionFg" />
);
