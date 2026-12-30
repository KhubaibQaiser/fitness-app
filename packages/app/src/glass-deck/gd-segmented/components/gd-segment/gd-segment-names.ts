/**
 * An icon-only item (the compact sidebar, 9.33) draws no label, so its accessible name must carry it: the
 * item's own name (the Inbox says its count) or else its label. The tooltip shows the label.
 */
export const gdSegmentNames = (label: string, name: string | undefined, iconOnly: boolean) => ({
  ariaLabel: name === undefined && !iconOnly ? undefined : (name ?? label),
  tip: iconOnly ? label : undefined,
});

/** The icon stands over its label, or alone: the count badge then sits on the icon. */
export const gdSegmentStacked = (buttonAlign: string, iconOnly: boolean): boolean =>
  buttonAlign === 'stacked' || iconOnly;
