'use client';

import { View } from 'tamagui';
import type { DetailRow } from './client-page-view';

/** The details well (design 5.6): only what is known; no rows, no well. */
export const ClientPageDetails = ({
  rows,
  delay,
}: {
  rows: readonly DetailRow[];
  delay: number | null;
}) =>
  rows.length === 0 ? null : (
    <section
      className={delay === null ? 'well flat kv' : 'well flat kv rise'}
      aria-label="Details"
      style={{ '--dl': `${delay ?? 0}ms` } as never}
    >
      {rows.map((r) => (
        <View key={r.label}>
          <span>{r.label}</span>
          <b>
            {r.value}
            {r.chip === undefined ? null : (
              <i className={r.chip.dot === 'filled' ? 'chip' : 'chip off'}>
                <i />
                {r.chip.label}
              </i>
            )}
          </b>
        </View>
      ))}
    </section>
  );
