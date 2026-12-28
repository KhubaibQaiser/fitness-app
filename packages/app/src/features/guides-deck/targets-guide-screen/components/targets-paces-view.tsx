'use client';

import { View } from 'tamagui';
import { GuideFormula } from '../../components/guide-formula';
import type { TargetsPaces } from '../targets-guide-paces';

export const TargetsPacesView = ({ view, loading }: { view: TargetsPaces; loading: boolean }) => (
  <View className={loading ? 'loading' : ''} aria-busy={loading}>
    <p className="p q">{view.sentence}</p>
    {view.cards.map((card) => (
      <View key={card.name} className="gcard">
        <View className="gt2">
          <b>{card.name}</b>
          <small>{card.protein}</small>
        </View>
        <p>{card.blurb}</p>
        <View className={card.inKg ? 'pace kgc' : 'pace'}>
          {card.paces.map((pace) => (
            <View key={pace.label}>
              <small>{pace.label}</small>
              <b aria-hidden={loading}>{pace.value}</b>
            </View>
          ))}
        </View>
      </View>
    ))}
    <GuideFormula lines={view.formula} />
    <p className="p q">
      Dragging Pace past the named paces warns instead of blocking, down to 800 kcal.
    </p>
  </View>
);
