import { readFileSync } from 'node:fs';
import path from 'node:path';
import { crc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { pictureParts, readSignature, UnreadableSignatureError } from '../src/signature';

const stored = readFileSync(path.join(import.meta.dirname, 'signature-drawn.txt'), 'utf8').trim();
const drawn = Buffer.from(stored, 'base64');
const HEAD = 33;

const part = (name: string, data = Buffer.alloc(0), length = data.length) => {
  const bytes = Buffer.concat([Buffer.alloc(4), Buffer.from(name), data, Buffer.alloc(4)]);
  bytes.writeUInt32BE(length, 0);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
};
const withParts = (...parts: Buffer[]) =>
  Buffer.concat([drawn.subarray(0, HEAD), ...parts, drawn.subarray(HEAD)]);
const read = (image: Buffer) => readSignature(image.toString('base64'));

describe('the parts of a signature that are read', () => {
  it('keeps a signature drawn in a browser byte for byte', () => {
    expect(pictureParts(drawn).equals(drawn)).toBe(true);
  });

  it.each([
    ['a date and a text', [part('tIME', Buffer.alloc(7)), part('tEXt', Buffer.from('Title\0x'))]],
    ['a part with a zero length', [part('tEXt')]],
    ['many parts', Array.from({ length: 100_000 }, () => part('teSt'))],
  ])('keeps only the picture of a PNG with %s', async (_label, parts) => {
    const image = withParts(...parts);
    expect(pictureParts(image).equals(drawn)).toBe(true);
    expect((await read(image)).equals(await read(drawn))).toBe(true);
  });

  it('keeps the colours of a PNG with a palette', () => {
    const image = Buffer.concat([
      drawn.subarray(0, HEAD),
      part('PLTE', Buffer.alloc(6)),
      part('tRNS', Buffer.alloc(1)),
      drawn.subarray(HEAD),
    ]);
    expect(pictureParts(image).equals(image)).toBe(true);
  });

  it.each([
    ['a part with a length past the end of the file', withParts(part('tEXt', drawn, 0xffffffff))],
    [
      'picture data with a length past the end of the file',
      withParts(part('IDAT', drawn, 0xffffffff)),
    ],
    ['a wrong start', Buffer.concat([Buffer.alloc(8), drawn.subarray(8)])],
    ['a file cut inside its first part', drawn.subarray(0, 12)],
    ['an empty file', Buffer.alloc(0)],
  ])('calls %s unreadable', async (_label, image) => {
    await expect(read(image)).rejects.toBeInstanceOf(UnreadableSignatureError);
  });
});
