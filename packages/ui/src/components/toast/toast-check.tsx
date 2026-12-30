'use client';

import { View } from 'react-native';
import Svg from 'react-native-svg';
import { GD_CHECK_D } from '../../glass-deck/gd-form-logic';
import { GD_ICON_USES } from '../../glass-deck/gd-icon/gd-icon-strokes';
import { GD_BEZIER, GD_MS } from '../../glass-deck/gd-motion';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { DrawPath } from '../../motion/draw-path';
import { TOAST_LOOK, TOAST_MOTION } from './toast-layout';

const { size, stroke } = GD_ICON_USES.toast;
const TIMING = { ms: GD_MS.move, delayMs: TOAST_MOTION.drawDelayMs, bezier: GD_BEZIER.out };

export const ToastCheck = ({ twoLine }: { twoLine: boolean }) => (
  <View aria-hidden style={{ marginTop: twoLine ? TOAST_LOOK.check.twoLineTop : 0 }}>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <DrawPath d={GD_CHECK_D} stroke={useGdColors().ink} strokeWidth={stroke} timing={TIMING} />
    </Svg>
  </View>
);
