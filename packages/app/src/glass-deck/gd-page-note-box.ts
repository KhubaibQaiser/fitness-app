import { GD_SHELL } from '@gymos/ui';

/** The prototype lifts the phone note 96 off the bottom; the note pads itself by 24 of them. */
const PHONE_DOCK_CLEARANCE = 72;

/**
 * The box a full-page empty or error note is centred in, so every page centres it on one point: the whole
 * content area beside the sidebar, or on the phone (`start` null) the screen above the dock.
 */
export const gdPageNoteBox = (start: number | null, safeBottom: number) =>
  ({
    position: 'absolute',
    top: 0,
    bottom: start === null ? safeBottom + PHONE_DOCK_CLEARANCE : 0,
    start: start ?? 0,
    end: start === null ? 0 : GD_SHELL.pad.end,
  }) as const;
