import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('120 Hz on ProMotion iPhones (motion.md §2)', () => {
  it('opts the app in with CADisableMinimumFrameDurationOnPhone', () => {
    const app = JSON.parse(
      readFileSync(new URL('../../../../apps/mobile/app.json', import.meta.url), 'utf8'),
    ) as { expo: { ios: { infoPlist?: Record<string, unknown> } } };
    expect(app.expo.ios.infoPlist?.CADisableMinimumFrameDurationOnPhone).toBe(true);
  });
});
