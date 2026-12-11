'use client';

import { View } from 'tamagui';
import { parseNote, type NoteInline } from './client-page-note';

/** One line's parts as text, bold and italic. */
const inline = (parts: readonly NoteInline[]) =>
  parts.map((p, i) => {
    const text = p.italic ? <i key={i}>{p.text}</i> : p.text;
    return p.bold ? <b key={i}>{text}</b> : <span key={i}>{text}</span>;
  });
const items = (rows: readonly NoteInline[][]) =>
  rows.map((parts, j) => <li key={j}>{inline(parts)}</li>);

/**
 * A note's body (shared 9.26, `.nb`): the stored text read into plain parts and drawn as React text, so nothing
 * in a note can become markup, a script or a link. Bold, italic, both lists and line breaks; an older plain note
 * is its text.
 */
export const ClientPageNoteBody = ({ body, first = false }: { body: string; first?: boolean }) => (
  <View className={first ? 'nb n0' : 'nb'}>
    {parseNote(body).map((b, i) =>
      b.kind === 'blank' ? (
        <br key={i} />
      ) : b.kind === 'line' ? (
        <p key={i}>{inline(b.parts)}</p>
      ) : b.kind === 'ul' ? (
        <ul key={i}>{items(b.items)}</ul>
      ) : (
        <ol key={i}>{items(b.items)}</ol>
      ),
    )}
  </View>
);
