'use client';

import { Text, View } from 'tamagui';
import { GdAccordion } from '../../../glass-deck/gd-accordion/gd-accordion';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import type { VitalsForm } from '../use-vitals-form';
import { VitalsField } from './vitals-field';

export const VitalsMoreWell = ({ m }: { m: VitalsForm }) => (
  <GdWellSection icon="plus" title="More, if you measured">
    <GdAccordion
      open={m.fields.open}
      onToggle={m.fields.toggle}
      items={[
        {
          key: 'measure',
          title: 'More measurements',
          small: 'Chest, hip, arms, thighs',
          body: (
            <span className="pad" ref={m.fields.section('measure')}>
              <View className="fg six">
                {(['chest', 'hip', 'armL', 'armR', 'thighL', 'thighR'] as const).map((id) => (
                  <VitalsField key={id} m={m} id={id} />
                ))}
              </View>
            </span>
          ),
        },
        {
          key: 'heart',
          title: 'Heart and blood pressure',
          small: 'Resting heart rate, blood pressure',
          body: (
            <span className="pad" ref={m.fields.section('heart')}>
              <VitalsField m={m} id="rhr" />
              <Text className="sub">Blood pressure</Text>
              <View role="group" aria-label="Blood pressure" className="fg">
                <VitalsField m={m} id="sys" />
                <VitalsField m={m} id="dia" />
              </View>
            </span>
          ),
        },
      ]}
    />
  </GdWellSection>
);
