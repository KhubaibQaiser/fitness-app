import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from '../../glass-deck/gd-icon-button.native';
import type { ToolsNativeLook } from './use-tools-native-look.native';

/**
 * Native: the head (Tools 5.1, 5.10): the title, read as the screen's heading, and the round help button that
 * opens the guides (shared 9.41: far glass with no shadow, `flat`). 54 tall at least, 2 above and 12 below; the button overhangs 2 at the top and
 * bottom. The line under the title is desktop's.
 */
export const ToolsNativeHead = ({
  look,
  guidesOpen,
  onGuides,
}: {
  look: ToolsNativeLook;
  guidesOpen: boolean;
  onGuides: () => void;
}) => (
  <View
    testID="tools-block-head"
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 54,
      paddingTop: 2,
      paddingBottom: 12,
    }}
  >
    <Text role="heading" style={look.title}>
      Tools
    </Text>
    <View style={{ marginStart: 'auto', marginVertical: -2 }}>
      <GdIconButton name="Guides" seat={44} popup={{ open: guidesOpen }} onPress={onGuides} flat>
        <GdIcon name="help" color={look.c.ink} />
      </GdIconButton>
    </View>
  </View>
);
