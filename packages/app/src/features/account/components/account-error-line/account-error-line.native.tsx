import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { useAccountErrorLine } from '../../use-account-error-line.native';
import { AccountFold } from '../account-fold.native';

/**
 * Native: the error line under a row (Account 5.13, 5.16): the 16 px `alert` and the sentence in `flag`, an
 * alert for assistive technology. It opens its own room on the layout spring and takes none when shut (7.3).
 * Web: `account-error-line.tsx`.
 */
export const AccountErrorLine = ({
  text,
  inSheet = false,
}: {
  text: string | undefined;
  /** In the sign-out-all sheet the line sits 12 under the hint, with no room below (5.18). */
  inSheet?: boolean;
}) => {
  const { s, reduced, open, words } = useAccountErrorLine(text);
  return (
    <AccountFold open={open} reduced={reduced}>
      <View
        // Open, the line is one element read as an alert (the icon is decoration).
        accessible={open}
        {...(open
          ? { accessibilityRole: 'alert' as const, accessibilityLiveRegion: 'polite' as const }
          : {})}
        style={{
          flexDirection: 'row',
          gap: 6,
          paddingTop: inSheet ? 12 : 0,
          paddingBottom: inSheet ? 0 : 10,
        }}
      >
        <View style={{ marginTop: 2 }}>
          <GdIcon name="alert" use="kind" color={s.c.flag} />
        </View>
        <Text style={s.error}>{words}</Text>
      </View>
    </AccountFold>
  );
};
