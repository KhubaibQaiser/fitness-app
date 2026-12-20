import { Redirect, useLocalSearchParams } from 'expo-router';
import { PartsAccordion } from '../../src/dev/parts/parts-accordion';
import { PartsFrame } from '../../src/dev/parts/parts-frame';
import { PartsGoal } from '../../src/dev/parts/parts-goal';
import { PartsScrollWell } from '../../src/dev/parts/parts-scroll-well';
import { PartsToolsLoading } from '../../src/dev/parts/parts-tools-loading';

/**
 * Dev only, no sign-in: one shared native Glass Deck part on the sky before a screen uses it, picked by
 * `exp://<host>/--/dev/parts?part=<name>`: `scroll-well` (N1, the default: long enough to scroll under the dock), `accordion` (N2), `goal` (N3; add
 * `&wait` for no body details), `tools-loading` (Tools held loading, T3: the whole screen, no frame). A release build goes to `/`.
 */
export default function DevPartsPage() {
  const { part, wait } = useLocalSearchParams<{ part?: string; wait?: string }>();
  if (process.env.NODE_ENV === 'production') return <Redirect href="/" />;
  if (part === 'tools-loading') return <PartsToolsLoading />;
  return (
    <PartsFrame>
      {part === 'accordion' ? (
        <PartsAccordion />
      ) : part === 'goal' ? (
        <PartsGoal wait={wait !== undefined} />
      ) : (
        <PartsScrollWell />
      )}
    </PartsFrame>
  );
}
