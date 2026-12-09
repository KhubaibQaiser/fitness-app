import type { ReactNode, RefObject } from 'react';

export type GdSheetProps = {
  open: boolean;
  /** Escape, a tap on the scrim, or the back gesture asks for this; the screen sets `open` false. */
  onClose: () => void;
  /** Names the dialog. */
  title: string;
  /** A line under the title that describes it. */
  hint?: string | undefined;
  /** The first field, which takes focus 60 ms after opening. */
  initialFocus?: RefObject<{ focus: () => void } | null>;
  /** Fields, then the buttons (8 apart, 24 below the last field: `GD_SHEET.inside`). */
  children: ReactNode;
};
