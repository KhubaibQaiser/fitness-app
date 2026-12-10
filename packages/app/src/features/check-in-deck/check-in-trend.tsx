'use client';

import { View } from 'tamagui';
import { checkInDate } from './check-in-context';
import { useCheckInTrend } from './use-check-in-trend';

/**
 * The mini trend (shared 9.49, design 5.4): the weigh-ins as a line with dots, the planned path dashed from the
 * first of them at the goal's pace; the new weigh-in arrives as a drawn segment and a dot that pops.
 */
export const CheckInTrend = ({
  points,
  weeklyKg,
  draw,
}: {
  points: readonly { date: string; kg: number; isNew: boolean }[];
  weeklyKg: number | null;
  draw: boolean;
}) => {
  const { onLayout, drawing: t, enough } = useCheckInTrend(points, weeklyKg);
  if (!enough) return null;
  const first = points[0];
  const last = points.at(-1);
  return (
    <View onLayout={onLayout}>
      {t === null ? (
        <svg className="trend" aria-hidden />
      ) : (
        <svg
          className={draw ? 'trend draw' : 'trend'}
          viewBox={`0 0 ${t.width} 76`}
          role="img"
          aria-label={`Weight at the last ${points.length} check-ins, from ${first ? checkInDate(first.date) : ''} to ${last ? checkInDate(last.date) : ''}, against the planned path`}
        >
          {t.planned === null ? null : <path className="pl" d={t.planned} />}
          <path className="ln" d={t.line} />
          {t.segment === null ? null : (
            <path
              className="ln seg"
              d={t.segment.d}
              style={{ ['--len' as string]: t.segment.length }}
            />
          )}
          {t.dots.map((d) => (
            <circle
              key={d.key}
              className={d.isNew ? 'nw' : 'dt'}
              cx={d.x}
              cy={d.y}
              r={d.isNew ? 4 : 3}
            />
          ))}
        </svg>
      )}
      <span className="tcap">
        <i>Weigh-ins</i>
        {weeklyKg === null ? null : <i>Planned path</i>}
      </span>
    </View>
  );
};
