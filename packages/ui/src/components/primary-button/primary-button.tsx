'use client';

import { KitButton, type KitButtonProps } from '../kit-button/kit-button';
import { PrimaryButtonFace } from './components/primary-button-face';

export const PrimaryButton = (props: KitButtonProps) => (
  <KitButton {...props} face={PrimaryButtonFace} spinner="actionFg" />
);
