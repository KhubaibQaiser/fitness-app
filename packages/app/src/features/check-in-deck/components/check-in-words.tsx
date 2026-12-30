'use client';

import type { CheckInWords as Words } from '../weight-progress-words';

/** A run of words with the server's figures in bold (design 5.14). */
export const CheckInWords = ({ words }: { words: Words }) => (
  <>{words.map((part, i) => (part.b ? <b key={i}>{part.t}</b> : <span key={i}>{part.t}</span>))}</>
);
