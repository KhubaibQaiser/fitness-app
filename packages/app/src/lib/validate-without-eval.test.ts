import { expect, it } from 'vitest';
import { z } from 'zod';
import { config } from 'zod/v4/core';
import { validateWithoutEval } from './validate-without-eval';

it('turns off Zod JIT at startup and still validates object inputs', () => {
  const settings = config();
  const hadJitless = Object.hasOwn(settings, 'jitless');
  const previousJitless = settings.jitless;
  try {
    config({ jitless: false });
    validateWithoutEval();
    expect(config().jitless).toBe(true);

    const schema = z.object({ name: z.string().min(1) });
    expect(schema.safeParse({ name: 'Coach' }).success).toBe(true);
    expect(schema.safeParse({ name: '' }).success).toBe(false);
  } finally {
    if (hadJitless) {
      config({ jitless: previousJitless });
    } else {
      delete settings.jitless;
    }
  }
});
