'use client';

import type * as EnrichedHtml from 'react-native-enriched-html';

type NoteLibrary = typeof EnrichedHtml;
let loading: Promise<NoteLibrary> | undefined;

/**
 * Loads react-native-enriched-html in the browser, once. Tiptap's `useEditor` reads `window.next` when its module
 * is first evaluated and, seeing Next.js, turns immediate rendering off; the library (1.3.0) does not pass
 * `immediatelyRender` and assumes the editor exists on the first render, so its effects throw on `null.on`.
 * `window.next` is hidden only while the library's modules evaluate. A failed load is not cached, so the next
 * render tries again.
 */
export const loadNoteLibrary = (): Promise<NoteLibrary> => {
  loading ??= (async () => {
    const w = window as { next?: unknown };
    const next = w.next;
    delete w.next;
    try {
      return await import('react-native-enriched-html');
    } finally {
      w.next = next;
    }
  })().catch((err: unknown) => {
    loading = undefined;
    throw new Error('Could not load the note editor', { cause: err });
  });
  return loading;
};
