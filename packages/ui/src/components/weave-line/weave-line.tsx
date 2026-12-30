'use client';

import { Animated } from 'react-native';
import { Defs, LinearGradient, Path, Stop, Svg } from 'react-native-svg';
import { YStack } from 'tamagui';
import { gdSvgPaint } from '../../glass-deck/gd-svg-paint';
import { useThemeColours } from '../use-theme-colours';
import { useWeaveLineAnimation, type WeaveLineMode } from './use-weave-line-animation';

export type { WeaveLineMode } from './use-weave-line-animation';

type WeaveLineProps = {
  id: string;
  mode?: WeaveLineMode;
  height?: number;
  coachVividness?: number;
  clientVividness?: number;
};

const CLIENT_PATH =
  'M0,20 C15,32 30,32 45,20 C60,8 75,8 90,20 C105,32 120,32 135,20 C150,8 165,8 180,20 C195,32 210,32 225,20 C240,8 255,8 270,20 C285,32 300,32 300,20';
const COACH_PATH =
  'M0,20 C15,8 30,8 45,20 C60,32 75,32 90,20 C105,8 120,8 135,20 C150,32 165,32 180,20 C195,8 210,8 225,20 C240,32 255,32 270,20 C285,8 300,8 300,20';

/** Over-estimate of the braid length — only drives the splash draw-in dash. */
const PATH_LENGTH = 380;

const WEAVE_KEYS = [
  'weaveStroke1',
  'weaveStroke2',
  'clientWeaveStroke1',
  'clientWeaveStroke2',
  'textFaint',
] as const;

const clamp = (value: number): number => Math.min(Math.max(value, 0), 1);

export const WeaveLine = ({
  id,
  mode = 'idle',
  height = 40,
  coachVividness = 1,
  clientVividness = 1,
}: WeaveLineProps) => {
  const colours = useThemeColours(WEAVE_KEYS);
  const { drawn, drawSplash, pulse } = useWeaveLineAnimation(mode);

  const coachStart = colours.weaveStroke1;
  const coachEnd = colours.weaveStroke2;
  const clientStart = colours.clientWeaveStroke1;
  const clientEnd = colours.clientWeaveStroke2;
  const lost = colours.textFaint;

  const coachOpacity = clamp(coachVividness);
  const clientOpacity = clamp(clientVividness);
  const dashOffset = drawSplash ? PATH_LENGTH * (1 - drawn) : 0;
  const coachId = `weave-k-${id}`;
  const clientId = `weave-c-${id}`;

  if (mode === 'lost-signal') {
    return (
      <YStack
        width="100%"
        height={height}
        accessibilityRole="image"
        accessibilityLabel="Relationship signal lost"
      >
        <Svg viewBox="0 0 300 40" width="100%" height={height}>
          <Path
            d="M0,14 L300,14"
            {...gdSvgPaint({ stroke: lost })}
            strokeWidth={2}
            fill="none"
            opacity={0.6}
          />
          <Path
            d="M0,26 L300,26"
            {...gdSvgPaint({ stroke: lost })}
            strokeWidth={2}
            fill="none"
            opacity={0.6}
          />
        </Svg>
      </YStack>
    );
  }

  return (
    <YStack
      width="100%"
      height={height}
      accessibilityRole="image"
      accessibilityLabel="Coaching relationship weave"
    >
      <Animated.View style={{ opacity: pulse }}>
        <Svg viewBox="0 0 300 40" width="100%" height={height}>
          <Defs>
            <LinearGradient id={coachId} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" {...gdSvgPaint({ stopColor: coachStart })} />
              <Stop offset="100%" {...gdSvgPaint({ stopColor: coachEnd })} />
            </LinearGradient>
            <LinearGradient id={clientId} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" {...gdSvgPaint({ stopColor: clientStart })} />
              <Stop offset="100%" {...gdSvgPaint({ stopColor: clientEnd })} />
            </LinearGradient>
          </Defs>
          <Path
            d={COACH_PATH}
            stroke={`url(#${coachId})`}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            opacity={coachOpacity}
            strokeDasharray={PATH_LENGTH}
            strokeDashoffset={dashOffset}
          />
          <Path
            d={CLIENT_PATH}
            stroke={`url(#${clientId})`}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
            opacity={clientOpacity}
            strokeDasharray={PATH_LENGTH}
            strokeDashoffset={dashOffset}
          />
        </Svg>
      </Animated.View>
    </YStack>
  );
};
