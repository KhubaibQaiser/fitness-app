import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_SHELL: { pad: { end: 16 } },
}));

const { gdPageNoteBox } = await import('./gd-page-note-box');

describe('the full-page note box', () => {
  it('on desktop is the content area beside the sidebar, the same for every page', () => {
    expect(gdPageNoteBox(248, 0)).toEqual({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 248,
      end: 16,
    });
  });

  it('on the phone is the screen above the dock', () => {
    expect(gdPageNoteBox(null, 34)).toEqual({
      position: 'absolute',
      top: 0,
      bottom: 106,
      start: 0,
      end: 0,
    });
  });
});
