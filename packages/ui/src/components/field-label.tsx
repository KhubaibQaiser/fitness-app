'use client';

import type { ReactNode } from 'react';
import { Label } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

/** A field's visible label, in the label role. */
export const FieldLabel = ({
  htmlFor,
  id,
  children,
}: {
  htmlFor?: string;
  id?: string;
  children: ReactNode;
}) => (
  <Label
    {...(htmlFor !== undefined ? { htmlFor } : {})}
    {...(id !== undefined ? { id } : {})}
    {...TYPE_ROLE_STYLES.label}
    color="$fgPrimary"
  >
    {children}
  </Label>
);
