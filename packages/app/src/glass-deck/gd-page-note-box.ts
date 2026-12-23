import { GD_EMPTY_NOTE, GD_SHELL } from '@gymos/ui';

/**
 * The box a full-page empty or error note is centred in, so every page centres it on one point: the whole
 * content area beside the sidebar, or on the phone (`start` null) the screen above the dock.
 */
export const gdPageNoteBox = (start: number | null, phonePadBottom: number) =>
  ({
    position: 'absolute',
    top: 0,
    bottom: start === null ? phonePadBottom - GD_EMPTY_NOTE.padding.phone : 0,
    start: start ?? 0,
    end: start === null ? 0 : GD_SHELL.pad.end,
  }) as const;
