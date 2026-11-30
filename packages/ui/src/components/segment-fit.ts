/** Each segment pads 12 px a side; the selected one adds a 16 px check and a 4 px gap; the track pads 2 px. */
export const SEGMENT_PAD_PX = 24;
export const SEGMENT_CHECK_PX = 20;
export const SEGMENT_TRACK_PAD_PX = 4;

/**
 * Whether every label fits as a segment in `trackWidth` (O66: the control becomes a list by measuring, not at
 * a fixed width). Unknown widths (not measured yet) count as fitting, so the first paint is the segments.
 */
export const segmentsFit = (labelWidths: readonly number[], trackWidth: number | undefined) => {
  if (trackWidth === undefined || labelWidths.length === 0) return true;
  const widest = Math.max(...labelWidths);
  // Measured at its 600 weight, the selected label can be the widest one.
  const needed =
    labelWidths.reduce((sum, w) => sum + w + SEGMENT_PAD_PX, 0) +
    SEGMENT_CHECK_PX +
    SEGMENT_TRACK_PAD_PX +
    widest * 0.04;
  return needed <= trackWidth;
};

/** N7: on native, four or five options are a list picker, not segments. */
export const NATIVE_LIST_MIN_OPTIONS = 4;
