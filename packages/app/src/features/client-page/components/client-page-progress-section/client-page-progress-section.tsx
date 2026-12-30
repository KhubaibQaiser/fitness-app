'use client';

import { Text, View } from 'tamagui';
import { GdEmptyNote } from '../../../../glass-deck/gd-empty-note/gd-empty-note';
import type { ClientPageProgressModel } from '../../use-client-page-progress';
import { ClientPageRecordWell } from '../client-page-record-well/client-page-record-well';
import { ClientPageProgressFigure } from './components/client-page-progress-figure';
import { ClientPageProgressSkeleton } from './components/client-page-progress-skeleton';

/**
 * Progress (design 5.8, 5.10; O402): a landmark named "Progress" and the focus target after "Try again"; inside it
 * the section's own loading or error, the empty note without a goal, or the metric, the figure block, the legend,
 * the pace sentence and the record (or its empty note).
 */
export const ClientPageProgressSection = ({
  p,
  desktop,
  goalHref,
  onGo,
}: {
  p: ClientPageProgressModel;
  desktop: boolean;
  goalHref: string;
  onGo: (href: string) => void;
}) => (
  <section
    ref={p.root}
    className="pgs"
    aria-label="Progress"
    tabIndex={-1}
    aria-busy={p.state === 'loading'}
  >
    {p.state === 'loading' ? (
      <ClientPageProgressSkeleton />
    ) : p.state === 'error' ? (
      <GdEmptyNote
        inFlow
        icon="alert"
        title="Can't load progress"
        line="Check your connection, then try again."
        action={{ label: 'Try again', onPress: p.retry }}
      />
    ) : p.goal === null || p.metric === null ? (
      <GdEmptyNote
        inFlow
        icon="path"
        title="Progress starts with a goal"
        line="Set a target weight and a pace to see the path ahead."
        action={{ label: 'Set goal', onPress: () => onGo(goalHref) }}
      />
    ) : (
      <>
        <View className="in metric">
          <span className="num">{p.metric.num}</span>
          <span className="unit">{p.metric.unit}</span>
          <Text className="cap">{p.metric.caption}</Text>
        </View>
        <ClientPageProgressFigure p={p} desktop={desktop} />
        {p.legend.length === 0 ? null : (
          <View className="in lg" aria-hidden>
            {p.legend.map((l) => (
              <span key={l.id}>
                {l.id === 'lw' ? (
                  <svg viewBox="0 0 18 8" aria-hidden>
                    <path d="M0 4Q4.5 -2 9 4T18 4" stroke="var(--gd-ink)" />
                    <path d="M0 4Q4.5 10 9 4T18 4" stroke="var(--gd-ink2)" />
                  </svg>
                ) : (
                  <i className={l.id} />
                )}
                {l.label}
              </span>
            ))}
          </View>
        )}
        {p.pace === null ? null : (
          <Text render="p" className="in pace">
            {p.pace.map((t, i) =>
              t.bold === true ? <b key={i}>{t.text}</b> : <span key={i}>{t.text}</span>,
            )}
          </Text>
        )}
        {p.record.empty === null ? (
          <ClientPageRecordWell p={p} onGo={onGo} />
        ) : (
          <GdEmptyNote inFlow icon="clock" title="No check-ins yet" line={p.record.empty} />
        )}
      </>
    )}
  </section>
);
