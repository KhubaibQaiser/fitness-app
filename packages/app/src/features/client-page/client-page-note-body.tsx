'use client';

import { lazy, Suspense } from 'react';
import { Text, View } from 'tamagui';
import { isPlainNote, noteText } from './client-page-note';
import { loadNoteLibrary } from './client-page-note-library';
import { ClientPageNotePlain } from './client-page-note-plain';
import { useClientPageNoteBody } from './use-client-page-note-body';

// The library's web renderer runs its own DOMPurify pass and needs a DOM, so it loads in the browser only.
const EnrichedText = lazy(() => loadNoteLibrary().then((m) => ({ default: m.EnrichedText })));

/**
 * A note's body (shared 9.26, `.nb`): the stored HTML, already cleaned by the API, drawn by the library's
 * read-only `EnrichedText` (never our own `dangerouslySetInnerHTML`). A link's first click shows its address in
 * the line under the note, the second opens it (`useClientPageNoteBody`). An older plain note is its text.
 */
export const ClientPageNoteBody = ({ body, first = false }: { body: string; first?: boolean }) => {
  const { revealed, ready, onLinkPress } = useClientPageNoteBody();
  const plain = <ClientPageNotePlain text={noteText(body)} />;
  return (
    <View className={first ? 'nb n0' : 'nb'}>
      {isPlainNote(body) || !ready ? (
        plain
      ) : (
        <Suspense fallback={plain}>
          <EnrichedText onLinkPress={onLinkPress}>{body}</EnrichedText>
        </Suspense>
      )}
      <Text className="na" aria-live="polite">
        {revealed ?? ''}
      </Text>
    </View>
  );
};
