'use client';

import { Text, View } from 'tamagui';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { GUIDANCE_COPY, PRIVACY_COPY, WEB_ERROR_REPORT_COPY } from '../../privacy-copy';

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
    <Text render="p">{PRIVACY_COPY}</Text>
    <Text render="p">{WEB_ERROR_REPORT_COPY}</Text>
    <Text render="p">{GUIDANCE_COPY}</Text>
  </GdWellSection>
);
