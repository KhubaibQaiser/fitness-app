import type { ReactNode, RefObject } from 'react';

export type GdSheetProps = {
  open: boolean;
  dimmed?: boolean;
  /** Escape, a tap on the scrim, or the back gesture asks for this; the screen sets `open` false. */
  onClose: () => void;
  /** Names the dialog. */
  title: string;
  titleMark?: ReactNode;
  /** A close button beside the title (Tools' guides, 5.11): its accessible name. */
  closeName?: string | undefined;
  /** A line under the title that describes it. */
  hint?: ReactNode;
  isQuestion?: boolean;
  noteId?: string | undefined;
  wide?: boolean;
  /** The first field, which takes focus 60 ms after opening. */
  initialFocus?: RefObject<{ focus: () => void } | null>;
  /** Where focus goes on close when the control that opened the sheet has left the page (the screen's primary control). */
  returnFocus?: RefObject<{ focus: () => void } | null>;
  pinnedFoot?: boolean;
  /** Fields, then the buttons (8 apart, 24 below the last field: `GD_SHEET.inside`). */
  children: ReactNode;
};
