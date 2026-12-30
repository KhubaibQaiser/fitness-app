import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const source = (name: string) =>
  readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');

describe('GestureRoot', () => {
  it('does not load Gesture Handler on web, where importing it breaks server render', () => {
    expect(source('./gesture-root.tsx')).not.toMatch(/from 'react-native-gesture-handler'/);
  });

  it('keeps the Gesture Handler root on native', () => {
    expect(source('./gesture-root.native.tsx')).toMatch(/GestureHandlerRootView/);
  });
});
