import { memoizeAsync } from './lazy-app';

const MAX_PIXELS = 4_000_000;
const MAX_SECONDS = 5;

export class UnreadableSignatureError extends Error {}

const loadSharp = memoizeAsync(async () => {
  const { default: sharp } = await import('sharp');
  sharp.block({ operation: ['VipsForeignLoad'] });
  sharp.unblock({ operation: ['VipsForeignLoadPngBuffer'] });
  return sharp;
});

export const readSignature = async (stored: string): Promise<Buffer> => {
  const sharp = await loadSharp();
  const image = Buffer.from(stored.slice(stored.indexOf(',') + 1), 'base64');
  try {
    return await sharp(image, { limitInputPixels: MAX_PIXELS })
      .flatten({ background: '#ffffff' })
      .png()
      .timeout({ seconds: MAX_SECONDS })
      .toBuffer();
  } catch (cause) {
    throw new UnreadableSignatureError('The signature is not a complete PNG image', { cause });
  }
};
