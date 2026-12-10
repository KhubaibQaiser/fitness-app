'use client';

import type { CSSProperties } from 'react';
import type { TextStyle } from 'react-native';
import { useGdRoll } from './use-gd-roll';
import { useGdRollMotion } from './use-gd-roll-motion';

const box: CSSProperties = {
  display: 'inline-block',
  position: 'relative',
  overflow: 'hidden',
  verticalAlign: 'bottom',
};
// The old figure sits over the new one at its top left; it stays hidden at the end (`fill: both`) until the next change.
const old: CSSProperties = {
  display: 'block',
  position: 'absolute',
  insetInlineStart: 0,
  top: 0,
  userSelect: 'none',
};
const oldAtEnd: CSSProperties = {
  ...old,
  insetInlineStart: 'auto',
  insetInlineEnd: 0,
  whiteSpace: 'nowrap',
};

/**
 * Web: a figure that rolls when `value` changes (10.4). The box is inline-block and clipped; the new
 * figure is in the flow and sets the box (no width animation), the old one is placed over it.
 * Inherits the surrounding type. `ready` false shows the value with no roll. `style` and `lineHeight`
 * are the native twin's (`gd-roll.native.tsx`, which cannot inherit type from a parent `Text`); the web
 * ignores them.
 */
export const GdRoll = ({
  value,
  ready = true,
  anchor = 'start',
}: {
  value: string;
  ready?: boolean;
  /** `end`: a right-aligned label; the old word leaves from the box's end, on one line (web only). */
  anchor?: 'start' | 'end';
  style?: TextStyle;
  lineHeight?: number;
}) => {
  const { previous, dir, count } = useGdRoll(value, ready);
  const { incoming, outgoing } = useGdRollMotion(count, previous !== null, dir);
  return (
    <span style={box}>
      <span ref={incoming} style={{ display: 'block' }}>
        {value}
      </span>
      {previous === null ? null : (
        <span ref={outgoing} aria-hidden="true" style={anchor === 'end' ? oldAtEnd : old}>
          {previous}
        </span>
      )}
    </span>
  );
};
