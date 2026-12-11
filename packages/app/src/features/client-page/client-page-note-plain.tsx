'use client';

/** A note as plain paragraphs, one per line: an older plain note, and the stand-in until the renderer loads. */
export const ClientPageNotePlain = ({ text }: { text: string }) =>
  text.split(/\r?\n/).map((line, i) => <p key={i}>{line}</p>);
