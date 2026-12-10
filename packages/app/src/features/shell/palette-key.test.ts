import { beforeAll, describe, expect, it, vi } from 'vitest';
import { paletteKeyAction, type PaletteKey } from './palette-key';

const key = (over: Partial<PaletteKey>): PaletteKey => ({
  key: '/',
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  defaultPrevented: false,
  target: null,
  ...over,
});

describe('which key the palette answers', () => {
  beforeAll(() => {
    vi.stubGlobal('HTMLElement', vi.fn());
  });
  it('opens on "/" when nothing else claimed it', () => {
    expect(paletteKeyAction(key({}))).toBe('slash');
  });
  it('leaves "/" alone when another listener already prevented it (Clients focuses its search)', () => {
    expect(paletteKeyAction(key({ defaultPrevented: true }))).toBeNull();
  });
  it('still toggles on Cmd+K and Ctrl+K', () => {
    expect(paletteKeyAction(key({ key: 'k', metaKey: true }))).toBe('toggle');
    expect(paletteKeyAction(key({ key: 'K', ctrlKey: true }))).toBe('toggle');
  });
});
