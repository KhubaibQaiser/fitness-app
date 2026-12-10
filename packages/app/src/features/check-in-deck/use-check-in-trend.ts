'use client';

import { useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { daysAgo } from '../../lib/format/dates';

const HEIGHT = 76;
const PAD = 6;

/**
 * The mini trend's geometry: a drawing of the server's weigh-ins and of the goal's planned pace from the first
 * of them, scaled into the box the fold gives it (76 tall), so the dots stay round. Nothing here is a figure
 * shown on screen.
 */
export const useCheckInTrend = (
  points: readonly { date: string; kg: number; isNew: boolean }[],
  weeklyKg: number | null,
) => {
  const [boxWidth, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const drawing = useMemo(() => {
    const firstPoint = points[0];
    const lastPoint = points.at(-1);
    if (firstPoint === undefined || lastPoint === undefined || points.length < 2 || boxWidth === 0)
      return null;
    const start = daysAgo(firstPoint.date);
    const day = (date: string) => start - daysAgo(date);
    const span = Math.max(1, day(lastPoint.date));
    const plannedEnd = weeklyKg === null ? null : firstPoint.kg + (weeklyKg * span) / 7;
    const all = [...points.map((p) => p.kg), ...(plannedEnd === null ? [] : [plannedEnd])];
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const range = Math.max(0.5, hi - lo);
    const x = (date: string) => PAD + (day(date) / span) * (boxWidth - PAD * 2);
    const y = (kg: number) => PAD + ((hi - kg) / range) * (HEIGHT - PAD * 2);
    const dots = points.map((p) => ({ key: p.date, x: x(p.date), y: y(p.kg), isNew: p.isNew }));
    const old = dots.filter((d) => !d.isNew);
    const fresh = dots.find((d) => d.isNew);
    const prev = old.at(-1);
    const segment =
      fresh === undefined || prev === undefined
        ? null
        : {
            d: `M${prev.x} ${prev.y}L${fresh.x} ${fresh.y}`,
            length: Math.ceil(Math.hypot(fresh.x - prev.x, fresh.y - prev.y)),
          };
    return {
      width: boxWidth,
      line: old.map((d, i) => `${i === 0 ? 'M' : 'L'}${d.x} ${d.y}`).join(''),
      segment,
      dots,
      planned:
        plannedEnd === null
          ? null
          : `M${x(firstPoint.date)} ${y(firstPoint.kg)}L${boxWidth - PAD} ${y(plannedEnd)}`,
    };
  }, [points, weeklyKg, boxWidth]);
  return { onLayout, drawing, enough: points.length >= 2 };
};
