import { Redirect, useLocalSearchParams } from 'expo-router';
import { PartsAccordion } from '../../src/dev/parts/parts-accordion';
import { PartsFrame } from '../../src/dev/parts/parts-frame';
import { PartsScrollWell } from '../../src/dev/parts/parts-scroll-well';

/**
 * Dev only, no sign-in: one shared native Glass Deck part on the sky before a screen uses it, picked by
 * `exp://<host>/--/dev/parts?part=<name>`: `scroll-well` (N1, the default: long enough to scroll under the
 * dock) or `accordion` (N2). A release build goes to `/`.
 */
export default function DevPartsPage() {
  const { part } = useLocalSearchParams<{ part?: string }>();
  if (process.env.NODE_ENV === 'production') return <Redirect href="/" />;
  return <PartsFrame>{part === 'accordion' ? <PartsAccordion /> : <PartsScrollWell />}</PartsFrame>;
}
