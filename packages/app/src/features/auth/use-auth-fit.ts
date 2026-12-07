'use client';

import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';
import { GD_FORM, useReducedMotion } from '@gymos/ui';
import { authBrandRide } from './auth-motion';
import { AUTH, authFitTop } from './auth-spec';

type Node = ComponentRef<typeof View>;
/** Native measures through `onLayout`; the web reads the DOM, so it passes none. */
type OnLayout = ((event: LayoutChangeEvent) => void) | undefined;
const NONE = undefined as OnLayout;

/**
 * Web: the phone fit rule (section 4) and the brand's ride (open point 16). After every commit the brand and
 * the form are measured before paint, so a change in what the panel holds and the padding that answers it
 * reach the panel's resize as one move. `rideKey` names the content: the brand rides the layout spring when a
 * change inside one content moves it, and re-centres at once when the content itself changes (5.1).
 * Native: `.native.ts`.
 */
export const useAuthFit = ({
  phone,
  top,
  windowHeight,
  floor,
  rideKey,
  ready,
}: {
  phone: boolean;
  /** The unfitted top padding: safe-top plus `atop`. */
  top: number;
  windowHeight: number;
  /** The least top padding on the phone: the doc's 24 below the safe area. */
  floor: number;
  rideKey: string;
  ready: boolean;
}) => {
  const reduced = useReducedMotion();
  const brand = useRef<Node>(null);
  const form = useRef<Node>(null);
  const [fitted, setFitted] = useState(top);
  const last = useRef<{ key: string; at: number; frame: string } | null>(null);
  useLayoutEffect(() => {
    const b = brand.current as unknown;
    const f = form.current as unknown;
    if (!(b instanceof HTMLElement) || !(f instanceof HTMLElement)) return;
    const column =
      top +
      b.offsetHeight +
      AUTH.phone.panelTop +
      f.offsetHeight +
      2 * GD_FORM.panel.padding +
      AUTH.phone.bottom;
    const next = phone ? authFitTop({ top, column, window: windowHeight, floor }) : top;
    if (next !== fitted) {
      // Renders again before paint; the ride is judged on that commit.
      setFitted(next);
      return;
    }
    const now = { key: rideKey, at: b.offsetTop, frame: `${phone}:${top}:${windowHeight}` };
    const was = last.current;
    last.current = now;
    if (ready && was !== null && was.key === now.key && was.frame === now.frame)
      authBrandRide(b, was.at - now.at, reduced);
  });
  return {
    top: phone ? fitted : top,
    brand,
    form,
    onBrandLayout: NONE,
    onFormLayout: NONE,
  };
};
