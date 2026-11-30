'use client';

import { isWeb } from 'tamagui';
import { fieldWebCss } from './field-css';

/** The web field rules, hoisted and deduped by React through `href`, so they are in the server HTML. */
export const FieldStyle = () =>
  isWeb ? (
    <style href="gymos-field" precedence="default">
      {fieldWebCss}
    </style>
  ) : null;
