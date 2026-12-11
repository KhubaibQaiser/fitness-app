'use client';

import { View } from 'tamagui';
import { parseNote, type NoteInline } from './client-page-note';
import { ClientPageNoteLink } from './client-page-note-link';

/** One line's parts as text, bold, italic and links. */
const inline = (parts: readonly NoteInline[]) =>
  parts.map((p, i) => {
    const italic = p.italic ? <i>{p.text}</i> : p.text;
    const text =
      p.href === undefined ? (
        italic
      ) : (
        <ClientPageNoteLink href={p.href}>{italic}</ClientPageNoteLink>
      );
    return p.bold ? <b key={i}>{text}</b> : <span key={i}>{text}</span>;
  });
const items = (rows: readonly NoteInline[][]) =>
  rows.map((parts, j) => <li key={j}>{inline(parts)}</li>);

/**
 * A note's body (shared 9.26, `.nb`): the stored text read into plain parts and drawn as React text, so nothing
 * in a note can become markup or a script. Bold, italic, both lists, line breaks and http, https or mailto links
 * (shown, then opened, by `ClientPageNoteLink`); an older plain note is its text.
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
