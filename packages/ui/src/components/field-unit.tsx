'use client';

import { Text } from 'tamagui';
import { inputText } from './field-css';

/** The unit sits after the input in the inline direction, so it lands at the end in LTR and RTL. */
export const FieldUnit = ({ id, children }: { id: string; children: string }) => (
  <Text id={id} flexShrink={0} paddingEnd={12} {...inputText} color="$fgSecondary">
    {children}
  </Text>
);
