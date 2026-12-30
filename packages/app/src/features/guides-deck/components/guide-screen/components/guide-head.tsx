import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from '../../../../../glass-deck/gd-icon-button';
import { GdPressable } from '../../../../../glass-deck/gd-pressable/gd-pressable';

export const GuideHead = ({
  title,
  titleId,
  who,
  desktop,
  onBack,
}: {
  title: string;
  titleId: string;
  who: string;
  desktop: boolean;
  onBack: () => void;
}) => (
  <>
    <View className="head">
      {desktop ? (
        <View className="bk2">
          <GdPressable
            role="button"
            aria-label="Back to Tools"
            onPress={onBack}
            style={{ borderRadius: 22 }}
          >
            <GlassDeckSurface
              depth="far"
              tint="g1"
              radius={22}
              style={{
                height: 44,
                paddingStart: 10,
                paddingEnd: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <GdIcon name="leftArrow" color="currentColor" />
              <Text className="bkn">Tools</Text>
            </GlassDeckSurface>
          </GdPressable>
        </View>
      ) : (
        <View className="hb">
          <GdIconButton name="Back to Tools" seat={44} onPress={onBack}>
            <GdIcon name="leftArrow" color="currentColor" />
          </GdIconButton>
        </View>
      )}
      <Text render="h1" id={titleId} className="h1">
        {title}
      </Text>
    </View>
    <p className="who">{who}</p>
  </>
);
