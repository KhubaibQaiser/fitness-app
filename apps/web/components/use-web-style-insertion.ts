'use client';

import { useServerInsertedHTML } from 'next/navigation';
import { createElement, Fragment, useState } from 'react';
import { StyleSheet } from 'react-native';
import { createThemeStyleFlush } from '@gymos/ui';

const canReadWebSheet = (sheet: object): sheet is { getSheet: () => unknown } =>
  'getSheet' in sheet && typeof sheet.getSheet === 'function';

const readWebSheet = () => {
  if (!canReadWebSheet(StyleSheet)) throw new Error('React Native Web stylesheet is unavailable');
  const sheet = StyleSheet.getSheet();
  if (
    typeof sheet !== 'object' ||
    sheet === null ||
    !('id' in sheet) ||
    typeof sheet.id !== 'string' ||
    !('textContent' in sheet) ||
    typeof sheet.textContent !== 'string'
  )
    throw new Error('React Native Web stylesheet has an invalid shape');
  return { id: sheet.id, textContent: sheet.textContent };
};

export const useWebStyleInsertion = () => {
  // The theme CSS goes in once per request, on the first flush.
  const [flushThemeStyles] = useState(createThemeStyleFlush);
  useServerInsertedHTML(() => {
    const sheet = readWebSheet();
    return createElement(
      Fragment,
      null,
      createElement('style', {
        dangerouslySetInnerHTML: { __html: sheet.textContent },
        id: sheet.id,
      }),
      flushThemeStyles(),
    );
  });
};
