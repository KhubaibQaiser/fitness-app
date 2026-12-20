import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { useAccountLook } from './use-account-look.native';

/**
 * Native: the error line under a row (Account 5.13, 5.16): the 16 px `alert` and the sentence in `flag`, an
 * alert for assistive technology. It takes no room when empty. Web: `account-error-line.tsx`.
 */
export const AccountErrorLine = ({
  text,
  inSheet = false,
}: {
  text: string | undefined;
  /** In the sign-out-all sheet the line sits 12 under the hint, with no room below (5.18). */
  inSheet?: boolean;
}) => {
  const s = useAccountLook();
  // An empty line is an empty view: no room, nothing read (web keeps its closed box too).
  if (!text) return <View />;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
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
      <Text style={s.error}>{text}</Text>
    </View>
  );
};
