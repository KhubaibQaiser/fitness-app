import type Sharp from 'sharp';
import { expect, it, vi } from 'vitest';
import { readSignature, UnreadableSignatureError } from '../src/signature';
import { SIGNATURE_PNG } from './signature-png';

vi.mock('sharp', async (importOriginal) => {
  const { default: sharp } = await importOriginal<{ default: typeof Sharp }>();
  const slow = () => {
    const image = sharp({
      create: { width: 5000, height: 5000, channels: 4, background: '#000000' },
    }).median(99);
    const timeout = image.timeout.bind(image);
    return Object.assign(image, { timeout: () => timeout({ seconds: 1 }) });
  };
  return { default: Object.assign(slow, { block: vi.fn(), unblock: vi.fn() }) };
});

it('does not call a signature unreadable when reading it takes too long', async () => {
  const error: unknown = await readSignature(SIGNATURE_PNG).catch((cause: unknown) => cause);
  expect(error).toBeInstanceOf(Error);
  expect(error).not.toBeInstanceOf(UnreadableSignatureError);
  expect(error).toHaveProperty('message', expect.stringMatching(/^timeout/));
});
