import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { ToolsNativeFold } from './tools-native-fold.native';
import { useToolsNativeAlert } from './use-tools-native-alert.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';

/**
 * Native: one error line under a group of narrow wells (shared 9.37): it names the bad fields in 500 14/20
 * `flag` with the 16 px `alert`, padding 4 16 0, opens on the layout spring, and takes no room when none is bad.
 * VoiceOver hears its words when they appear. Web: `tools-group-line.tsx`.
 */
export const ToolsNativeGroupLine = ({
  look,
  id,
  text,
  reduced,
}: {
  look: ToolsNativeLook;
  id: string;
  text: string | undefined;
  reduced: boolean;
}) => {
  useToolsNativeAlert(text);
  return (
    <ToolsNativeFold open={text !== undefined} reduced={reduced}>
      <View
        nativeID={id}
        accessible
        accessibilityRole="alert"
        style={{ flexDirection: 'row', gap: 6, paddingTop: 4, paddingHorizontal: 16 }}
      >
        <View style={{ marginTop: 2 }}>
          <GdIcon name="alert" use="kind" color={look.c.flag} />
        </View>
        <Text style={look.error}>{text ?? ''}</Text>
      </View>
    </ToolsNativeFold>
  );
};
