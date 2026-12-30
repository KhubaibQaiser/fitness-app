import { Text, View } from 'react-native';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { GUIDANCE_COPY, PRIVACY_COPY } from '../../privacy-copy';
import { useAccountLook } from '../../use-account-look.native';
import { AccountKvRow } from '../account-kv-row.native';

/** The build's version, as the web well and the shipped settings screen show it. */
const VERSION = '0.1.0-pilot';

/** Native: About and privacy (Account 5.19): the version, then the two sentences. Web: `account-about-well.tsx`. */
export const AccountAboutWell = () => {
  const s = useAccountLook();
  return (
    <GdWellSection icon="doc" title="About and privacy">
      <AccountKvRow first label="Version" value={VERSION} />
      <View style={s.privacyBox}>
        <Text style={s.privacy}>{PRIVACY_COPY}</Text>
      </View>
      <Text style={s.small}>{GUIDANCE_COPY}</Text>
    </GdWellSection>
  );
};
