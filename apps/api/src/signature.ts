import { memoizeAsync } from './lazy-app';

const MAX_PIXELS = 4_000_000;
const MAX_SIDE = 5_000;
const MAX_SECONDS = 5;

export class UnreadableSignatureError extends Error {}

const PICTURE_PARTS = new Set(
  ['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].map((name) => Buffer.from(name).readUInt32BE()),
);

export const pictureParts = (png: Buffer): Buffer => {
  const kept: Buffer[] = [];
  let from = 0;
  let start = 8;
  while (start + 12 <= png.length) {
    const end = start + 12 + png.readUInt32BE(start);
    if (!PICTURE_PARTS.has(png.readUInt32BE(start + 4))) {
      if (from < start) kept.push(png.subarray(from, start));
      from = end;
    }
    start = end;
  }
  kept.push(png.subarray(from));
  return Buffer.concat(kept);
};

const loadSharp = memoizeAsync(async () => {
  const { default: sharp } = await import('sharp');
  sharp.block({ operation: ['VipsForeignLoad'] });
  sharp.unblock({ operation: ['VipsForeignLoadPngBuffer'] });
  return sharp;
});

export const readSignature = async (stored: string): Promise<Buffer> => {
  const sharp = await loadSharp();
  const image = pictureParts(Buffer.from(stored.slice(stored.indexOf(',') + 1), 'base64'));
  try {
    const { width, height } = await sharp(image, { limitInputPixels: MAX_PIXELS }).metadata();
    if (Math.max(width, height) > MAX_SIDE) throw new Error(`${width} x ${height} is too large`);
    return await sharp(image, { limitInputPixels: MAX_PIXELS })
      .flatten({ background: '#ffffff' })
      .png()
      .timeout({ seconds: MAX_SECONDS })
      .toBuffer();
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes('timeout')) throw cause;
    throw new UnreadableSignatureError('The signature is not a readable PNG image', { cause });
  }
};
