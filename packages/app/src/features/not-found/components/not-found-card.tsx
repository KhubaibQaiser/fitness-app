'use client';

import { View } from 'react-native';
import { GdFarPlate, type GlassLook } from '@gymos/ui';
import { NOT_FOUND_DECK } from '../not-found-spec';

export type NotFoundCardProps = {
  pose: { y: number; scale: number; strip: number };
  tint: 'g1' | 'gd2';
  height: number;
  look: GlassLook;
  cardRef: (node: unknown) => void;
};

/**
 * A card behind the missing one (5.12): far glass placed up and smaller from its top centre, only its top
 * strip showing (the prototype's `clip-path: inset(0 0 calc(100% - strip) 0)`, here a clipping box so native
 * draws it too).
 */
export const NotFoundCard = ({ pose, tint, height, look, cardRef }: NotFoundCardProps) => (
  <View
    ref={cardRef}
    style={{
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
      height,
      transformOrigin: '50% 0%',
      transform: [{ translateY: pose.y }, { scale: pose.scale }],
    }}
  >
    <View style={{ height: pose.strip, overflow: 'hidden' }}>
      <GdFarPlate look={look} radius={NOT_FOUND_DECK.radius} tint={tint} style={{ height }} />
    </View>
  </View>
);
