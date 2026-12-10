'use client';

import { Text, View } from 'tamagui';
import { GdWellSection } from '../../glass-deck/gd-well-section';

/** The build's version, as the shipped settings screen shows it. */
const VERSION = '0.1.0-pilot';

/** About and privacy (Account 5.19): the version, then the privacy and guidance sentences, word for word
 * as shipped (the safety wording rule wins over the doc's shorter draft). */
export const AccountAboutWell = () => (
  <GdWellSection icon="doc" title="About and privacy" className="about">
    <View render="ul" className="kv">
      <View render="li">
        <Text className="k">Version</Text>
        <Text className="v">{VERSION}</Text>
      </View>
    </View>
    <Text render="p">
      Client health data never leaves this platform. Optional AI meal naming runs on our own
      infrastructure; every number is computed by verified formulas, and every AI generation is
      audit-logged.
    </Text>
    <Text render="p">GymOS provides general fitness nutrition guidance, not medical advice.</Text>
  </GdWellSection>
);
