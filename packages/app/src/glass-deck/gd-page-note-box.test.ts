import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_SHELL: { pad: { end: 16 } },
  GD_EMPTY_NOTE: { padding: { phone: 24 } },
}));

const { gdPageNoteBox } = await import('./gd-page-note-box');

describe('the full-page note box', () => {
  it('on desktop is the content area beside the sidebar, the same for every page', () => {
    expect(gdPageNoteBox(248, 24)).toEqual({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 248,
      end: 16,
    });
  });

  it('on the phone is the screen above the dock', () => {
    expect(gdPageNoteBox(null, 96)).toEqual({
      position: 'absolute',
      top: 0,
      bottom: 72,
      start: 0,
      end: 0,
    });
  });
});
