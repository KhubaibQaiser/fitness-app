'use client';

import { styled } from 'tamagui';
import { ButtonFace } from '../../kit-button/components/button-face';

/** Primary: the brand fill with its on-colour label and a 1px border on light surfaces (O69, F1c). */
export const PrimaryButtonFace = styled(ButtonFace, {
  name: 'PrimaryButton',
  backgroundColor: 'actionBg hover:actionBgHover press:actionBgPressed',
  borderWidth: 1,
  borderColor: 'actionBorder',
  color: 'actionFg',
});
