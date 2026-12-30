'use client';

import { Text, View } from 'tamagui';
import { GdSegmented } from '../../../../glass-deck/gd-segmented/gd-segmented';
import { RECORD_FILTERS, type ClientPageProgressModel } from '../../use-client-page-progress';
import { ClientPageRecordRow } from './components/client-page-record-row';

/**
 * Progress's record (design 5.10): the head (the count and the filter), then the list well of rows, newest first,
 * with "Show {n} more" under the twelve newest check-ins. A check-in row is a button that opens its body; the
 * other rows do not open.
 */
export const ClientPageRecordWell = ({
  p,
  onGo,
}: {
  p: ClientPageProgressModel;
  onGo: (href: string) => void;
}) => (
  <>
    <View className="in qlh">
      <Text render="p">{p.record.count}</Text>
      <View className="qflt">
        <GdSegmented
          variant="section"
          label="What the record shows"
          labelSize={13}
          items={RECORD_FILTERS}
          value={p.filter}
          onChange={p.onFilter}
        />
      </View>
    </View>
    <section className="well flat qrec" aria-label="The record">
      <ul key={p.filter} className="qtl">
        {p.record.rows.map((r) => (
          <ClientPageRecordRow
            key={r.key}
            r={r}
            isOpen={r.kind === 'check' && p.open === r.id}
            lit={r.kind === 'check' && p.sel === r.id}
            onRow={p.onRow}
            onRowIn={p.onRowIn}
            onRowOut={p.onRowOut}
            onGo={onGo}
          />
        ))}
        {p.record.hidden === 0 ? null : (
          <li>
            <button type="button" className="qmore" onClick={p.onMore}>
              Show {p.record.hidden} more
            </button>
          </li>
        )}
      </ul>
    </section>
  </>
);
