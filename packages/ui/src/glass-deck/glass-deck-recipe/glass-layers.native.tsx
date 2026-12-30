import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colorAndOpacity } from '../color-mix';
import type { GlassSpec } from '../glass-spec';
import { cssGradientLine } from '../gradient-line';

type Props = { spec: GlassSpec; width: number; height: number; radius: number };

/**
 * The two drawn layers of a glass surface on native: the top sheen (`linear-gradient(180deg, sheen,
 * transparent 42%)`) and the light edge, a 1 px gradient stroke inside the radius. A stroke needs no
 * mask, which answers how the ring is cut to 1 px inside a 28 or 32 radius (open point 23).
 */
export const GlassLayers = ({ spec, width, height, radius }: Props) => {
  const sheenId = useId();
  const edgeId = useId();
  const sheen = colorAndOpacity(spec.sheen);
  const line =
    spec.lightEdge === null ? null : cssGradientLine(spec.lightEdge.angleDeg, width, height);
  return (
    <Svg width={width} height={height} style={{ position: 'absolute' }} pointerEvents="none">
      <Defs>
        <LinearGradient id={sheenId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={sheen.color} stopOpacity={sheen.opacity} />
          <Stop offset={spec.sheenStop} stopColor={sheen.color} stopOpacity={0} />
        </LinearGradient>
        {spec.lightEdge !== null && line !== null ? (
          <LinearGradient id={edgeId} gradientUnits="userSpaceOnUse" {...line}>
            {spec.lightEdge.stops.map(([offset, colour]) => {
              const stop =
                colour === 'transparent'
                  ? { color: 'rgb(255,255,255)', opacity: 0 }
                  : colorAndOpacity(colour);
              return (
                <Stop
                  key={offset}
                  offset={offset}
                  stopColor={stop.color}
                  stopOpacity={stop.opacity}
                />
              );
            })}
          </LinearGradient>
        ) : null}
      </Defs>
      <Rect width={width} height={height} fill={`url(#${sheenId})`} />
      {spec.lightEdge === null ? null : (
        <G transform={[{ translateX: 0.5 }, { translateY: 0.5 }]}>
          <Rect
            width={width - 1}
            height={height - 1}
            rx={Math.max(radius - 0.5, 0)}
            ry={Math.max(radius - 0.5, 0)}
            fill="none"
            stroke={`url(#${edgeId})`}
            strokeWidth={1}
          />
        </G>
      )}
    </Svg>
  );
};
