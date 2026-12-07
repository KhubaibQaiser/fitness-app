import { useRef, useState, type ComponentRef } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';
import { GD_FORM } from '@gymos/ui';
import { AUTH, authFitTop } from './auth-spec';

type Node = ComponentRef<typeof View>;

/**
 * Native: the phone fit rule (section 4) from the brand's and the form's `onLayout`. The top edge is not
 * carried on native (build log, PR A1b item 1), and the brand does not ride (auth-motion.native.ts).
 */
export const useAuthFit = ({
  phone,
  top,
  windowHeight,
  floor,
}: {
  phone: boolean;
  top: number;
  windowHeight: number;
  /** The least top padding on the phone: the doc's 24 below the safe area. */
  floor: number;
  rideKey: string;
  ready: boolean;
}) => {
  const brand = useRef<Node>(null);
  const form = useRef<Node>(null);
  const [heights, setHeights] = useState({ brand: 0, form: 0 });
  const measure = (part: 'brand' | 'form') => (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    setHeights((h) => (h[part] === height ? h : { ...h, [part]: height }));
  };
  const column =
    top +
    heights.brand +
    AUTH.phone.panelTop +
    heights.form +
    2 * GD_FORM.panel.padding +
    AUTH.phone.bottom;
  return {
    top: phone ? authFitTop({ top, column, window: windowHeight, floor }) : top,
    brand,
    form,
    onBrandLayout: measure('brand'),
    onFormLayout: measure('form'),
  };
};
