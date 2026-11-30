'use client';

import { useContext, type ReactNode } from 'react';
import { isWeb, XStack } from 'tamagui';
import { FIELD_CLASS, RaisedSurface } from './field-css';

/** The bordered box: `bg.field`, the control edge (strong on raised surfaces), danger edge on error. */
export const FieldBox = ({
  invalid,
  children,
  width,
  flex,
}: {
  invalid: boolean;
  children: ReactNode;
  width?: number;
  flex?: number;
}) => {
  const raised = useContext(RaisedSurface);
  return (
    <XStack
      {...(isWeb ? { className: FIELD_CLASS } : {})}
      position="relative"
      alignItems="center"
      minHeight={44}
      minWidth={0}
      borderWidth={1}
      borderRadius={10}
      backgroundColor="$bgField"
      borderColor={
        invalid ? '$statusDangerBorder' : raised ? '$borderControlStrong' : '$borderControl'
      }
      {...(width !== undefined ? { width } : {})}
      {...(flex !== undefined ? { flex } : {})}
    >
      {children}
    </XStack>
  );
};
