'use client';

import { useId, type CSSProperties } from 'react';
import { Text, View } from 'tamagui';
import type { BirthDate } from '../../client-birth-date/use-birth-date';
import type { DetailGroup } from '../client-page-facts';
import { ClientPageAgeEdit } from './client-page-age-edit';

/**
 * The details well (design 5.6, widened by the owner on 2026-12-11): only what is known; no rows, no well.
 * Each row is a term and its value; the measurements are a labelled run in the same well. Layout v3 (O414,
 * question 3): from 1024 the runs flow into columns, a run never split (`.kvw`).
 */
export const ClientPageDetails = ({
  groups,
  delay,
  birthDate,
}: {
  groups: readonly DetailGroup[];
  delay: number | null;
  birthDate: BirthDate;
}) => {
  const id = useId();
  const style: CSSProperties & { '--dl': string } = { '--dl': `${delay ?? 0}ms` };
  return groups.length === 0 ? null : (
    <section
      className={delay === null ? 'well flat' : 'well flat rise'}
      aria-label="Details"
      style={style}
    >
      <View className="kvw">
        {groups.map((g, n) => (
          <View key={g.label ?? n}>
            {g.label === undefined ? null : (
              <h2 className="kvh" id={`${id}-${n}`}>
                {g.label}
                <span aria-hidden>Start → latest</span>
              </h2>
            )}
            <dl className="kv" aria-labelledby={g.label === undefined ? undefined : `${id}-${n}`}>
              {g.rows.map((r) => (
                <View key={r.label}>
                  <Text render="dt">{r.label}</Text>
                  <Text render="dd" className={r.label === 'Age' ? 'ed' : ''}>
                    {r.spoken === undefined ? (
                      r.value
                    ) : (
                      <>
                        <span aria-hidden>
                          {r.value}
                          {r.change === undefined ? null : <em>{r.change}</em>}
                        </span>
                        <span className="sr">{r.spoken}</span>
                      </>
                    )}
                    {r.label === 'Age' ? <ClientPageAgeEdit m={birthDate} /> : null}
                    {r.chip === undefined ? null : (
                      <i className={r.chip.dot === 'filled' ? 'chip' : 'chip off'}>
                        <i />
                        {r.chip.label}
                      </i>
                    )}
                  </Text>
                </View>
              ))}
            </dl>
          </View>
        ))}
      </View>
    </section>
  );
};
