'use client';

import { Text, View } from 'tamagui';
import { BodyFatEstimateRow } from '../../../components/body-fat-estimate/body-fat-estimate-row';
import { GdAccordion } from '../../../glass-deck/gd-accordion/gd-accordion';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInOptField } from './check-in-opt-field';

/** "More, if you measured" (design 5.9): the accordion of two sections, one open at a time, none at first. */
export const CheckInMoreWell = ({ m }: { m: CheckInModel }) => (
  <GdWellSection icon="plus" title="More, if you measured">
    <View className="sk">
      <GdAccordion
        open={m.form.open}
        onToggle={m.form.toggle}
        items={[
          {
            key: 'heart',
            title: 'Heart and blood pressure',
            small: 'Resting heart rate, blood pressure',
            body: (
              <View className="pad">
                <View className="fg">
                  <CheckInOptField m={m} id="rhr" label="Resting heart rate" />
                </View>
                <Text className="sub">Blood pressure</Text>
                <View role="group" aria-label="Blood pressure" className="fg">
                  <CheckInOptField m={m} id="sys" label="Systolic" />
                  <CheckInOptField m={m} id="dia" label="Diastolic" />
                </View>
                <Text className="hlp e">The engine checks these for red flags.</Text>
              </View>
            ),
          },
          {
            key: 'body',
            title: 'Body measurements',
            small: 'Muscle mass, waist, hip, chest',
            body: (
              <View className="pad">
                <View className="fg">
                  <CheckInOptField m={m} id="muscle" label="Muscle mass" />
                  <CheckInOptField m={m} id="waist" label="Waist" />
                  <CheckInOptField m={m} id="hip" label="Hip" />
                  <CheckInOptField m={m} id="chest" label="Chest" />
                </View>
                <BodyFatEstimateRow words={m.bodyFat} reduced={m.reduced} />
              </View>
            ),
          },
        ]}
      />
    </View>
  </GdWellSection>
);
