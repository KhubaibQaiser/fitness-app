'use client';

import { useId } from 'react';
import { View } from 'tamagui';
import { INTAKE_CHART_HEIGHT as H } from './intake-chart';
import { useIntakeChart } from './use-intake-chart';
import type { IntakeModel } from './use-intake-screen';

/** The path chart in the review's Goal well (design 5.13): today's weight, the path ahead, the goal and its date. */
export const IntakeChart = ({ m }: { m: IntakeModel }) => {
  const clip = useId();
  const { width, onLayout, view } = useIntakeChart(m);
  if (view === null) return null;
  const { today, goal } = view;
  const from = `M${today.x} ${today.y}`;
  const hot = goal?.hot === true ? ' hot' : '';
  return (
    <View className="jcw" onLayout={onLayout}>
      {width === 0 ? (
        <svg className="jc" aria-hidden />
      ) : (
        // Keyed by its words, so a path that changes is drawn again (7.15).
        <svg
          key={view.name}
          className="jc"
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          aria-label={view.name}
        >
          <clipPath id={clip}>
            <rect className="wipe" width={width} height={H} />
          </clipPath>
          <line className="ax" x1={0} x2={width} y1={H - 20} y2={H - 20} />
          {goal === null ? null : (
            <g clipPath={`url(#${clip})`}>
              {goal.aggressive === null ? null : (
                <>
                  <path className="rec" d={`${from}L${goal.aggressive.x} ${goal.aggressive.y}`} />
                  <circle className="rec" cx={goal.aggressive.x} cy={goal.aggressive.y} r={3} />
                </>
              )}
              <path className={`pa${hot}`} pathLength={1} d={`${from}L${goal.x} ${goal.y}`} />
              <circle className={`gl${hot}`} cx={goal.x} cy={goal.y} r={5} />
              {goal.words.map((w, i) => (
                <text
                  key={w.y}
                  className={i === 0 ? 'b' : undefined}
                  textAnchor="end"
                  x={width}
                  y={w.y}
                >
                  {w.text}
                </text>
              ))}
            </g>
          )}
          <circle className="dt" cx={today.x} cy={today.y} r={4} />
          <text className="b" x={0} y={today.labelY}>
            {today.text}
          </text>
          <text x={0} y={H - 4}>
            Today
          </text>
        </svg>
      )}
      {view.note === null ? null : <p className="jnote">{view.note}</p>}
    </View>
  );
};
