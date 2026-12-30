'use client';

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GD_ICON_USES, gdSvgPaint, type GlassDeckColors } from '@gymos/ui';
import { tr, transitionCss, webStyle } from '../../today-motion-style';

const CHECK = 'M5 12.500l4.500 4.500L19 7.500';

/**
 * The done moment's stamp and sweep (design.md 5.7): a 96 px `lens` disc stamps the card's centre (scale
 * .3 to 1 on the card curve, opacity in 80 ms) while a 48 px check draws itself, and a band of light 55%
 * wide sweeps the glass.
 */
export const TodayDoneStamp = ({
  on,
  c,
  shadowNear,
  reduced,
}: {
  on: boolean;
  c: GlassDeckColors;
  shadowNear: string;
  reduced: boolean;
}) => {
  const use = GD_ICON_USES.doneStamp;
  return (
    <>
      <View
        pointerEvents="none"
        aria-hidden
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: '55%',
            start: 0,
            opacity: on ? 0.9 : 0,
            transform: [{ translateX: on ? '290%' : '-110%' }],
          },
          webStyle({
            backgroundImage: `linear-gradient(100deg, transparent, ${c.edgeHi} 48%, transparent)`,
            transition: on ? transitionCss('sweep', reduced) : 'none',
          }),
        ]}
      />
      <View
        pointerEvents="none"
        aria-hidden
        style={[
          {
            position: 'absolute',
            top: '50%',
            start: '50%',
            width: 96,
            height: 96,
            marginTop: -48,
            marginStart: -48,
            borderRadius: 48,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.lens,
            boxShadow: shadowNear,
            opacity: on ? 1 : 0,
            transform: [{ scale: on ? 1 : 0.3 }],
          },
          tr('stamp', reduced),
        ]}
      >
        <Svg
          width={use.size}
          height={use.size}
          viewBox="0 0 24 24"
          fill="none"
          {...gdSvgPaint({ stroke: c.onLens })}
          strokeWidth={use.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path
            d={CHECK}
            strokeDasharray={30}
            strokeDashoffset={on ? 0 : 30}
            {...({ style: { transition: transitionCss('check', reduced) } } as object)}
          />
        </Svg>
      </View>
    </>
  );
};
