'use client';

import { View as RnView, Text, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { View, type ViewProps } from 'tamagui';
import {
  GD_CHECK_D,
  GD_FORM,
  GD_FORM_STYLE_HREF,
  GD_MS,
  gdFormWebCss,
  GdRoll,
  gdSpringEasing,
} from '@gymos/ui';
import type { GdGoBodyProps } from './gd-go-types';
import { useGdGo } from './use-gd-go';

const { go } = GD_FORM;

const css = (style: Record<string, unknown>) => style as unknown as ViewStyle;

/**
 * Web: the inside of the primary after a submit (9.14). Waiting: the label rolls to the waiting words, the
 * arrow fades out over 140 ms and the label slides 14 px to the middle over 390 ms on the control spring's
 * curve, and a band of light crosses on a loop. Success: the band stops, the label fades, the check draws.
 * Reduced motion: no band, the label takes the middle at once, the words crossfade. Native: `.native.tsx`.
 */
export const GdGoBody = ({ label, form, textStyle, color, arrow }: GdGoBodyProps) => {
  const g = useGdGo(label, form);
  const shift = g.reduced
    ? `opacity ${GD_MS.reduced}ms linear`
    : `transform ${go.labelMs}ms ${gdSpringEasing('control')}, opacity ${go.labelOutMs}ms linear`;
  return (
    <>
      <style href={GD_FORM_STYLE_HREF} precedence="default">
        {gdFormWebCss()}
      </style>
      <RnView
        style={css({
          transform: [{ translateX: g.state.labelShift }],
          opacity: g.state.label ? 1 : 0,
          transition: shift,
        })}
      >
        <Text style={[textStyle, { color }]}>
          <GdRoll value={g.words} />
        </Text>
      </RnView>
      <RnView
        style={css({
          opacity: g.state.arrow ? 1 : 0,
          transition: `opacity ${g.reduced ? GD_MS.reduced : go.arrowFadeMs}ms linear`,
        })}
      >
        {arrow}
      </RnView>
      <RnView
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          start: 0,
          end: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg
          width={go.check.size}
          height={go.check.size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={go.check.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path
            d={GD_CHECK_D}
            strokeDashoffset={g.state.check ? 0 : go.check.dash}
            opacity={g.reduced && !g.state.check ? 0 : 1}
            {...({ className: `gd-check${g.reduced ? ' gd-rm' : ''}` } as object)}
          />
        </Svg>
      </RnView>
      {g.state.band ? (
        <View
          pointerEvents="none"
          // The band's loop is CSS: the stylesheet's `gd-sweep`, from -110% to 290%.
          className="gd-sweep"
          // The mobile typecheck reads this web file too and its Tamagui style type rejects React Native's `ViewStyle`.
          style={
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
            css({
              position: 'absolute',
              top: 0,
              bottom: 0,
              start: 0,
              width: `${go.band.widthPercent}%`,
              transform: [{ translateX: `${go.band.fromPercent}%` }],
              backgroundImage: `linear-gradient(${go.band.angle}deg, ${g.sweep.ls0}, ${g.sweep.ls} ${go.band.midStopPercent}%, ${g.sweep.ls0})`,
            }) as ViewProps['style']
          }
        />
      ) : null}
    </>
  );
};
