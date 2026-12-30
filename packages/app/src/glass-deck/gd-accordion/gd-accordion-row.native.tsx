import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdIcon } from '@gymos/ui';
import { GdPressable } from '../gd-pressable/gd-pressable';
import type { GdAccordionItem } from './gd-accordion';
import { useGdAccordionItem } from './use-gd-accordion-item.native';
import type { useGdAccordionLook } from './use-gd-accordion-look.native';

/**
 * Native: one accordion row (shared 9.40): the header, a button VoiceOver reads as expanded or collapsed, and
 * its body, which folds to nothing and leaves the accessibility tree while closed.
 */
export const GdAccordionRow = ({
  item,
  on,
  first,
  reduced,
  look,
  onToggle,
}: {
  item: GdAccordionItem;
  on: boolean;
  first: boolean;
  reduced: boolean;
  look: ReturnType<typeof useGdAccordionLook>;
  onToggle: (key: string) => void;
}) => {
  const m = useGdAccordionItem(on, reduced);
  return (
    <View style={first ? undefined : look.rule}>
      <GdPressable
        accessibilityRole="button"
        accessibilityState={{ expanded: on }}
        onPress={() => onToggle(item.key)}
        style={look.header}
        contentStyle={look.headerContent}
      >
        <View style={look.words}>
          <Text style={look.title}>{item.title}</Text>
          <Text style={look.small}>{item.small}</Text>
        </View>
        <Animated.View style={m.chevron}>
          <GdIcon name="down" color={look.ink2} />
        </Animated.View>
      </GdPressable>
      <Animated.View
        testID={`gd-accordion-body-${item.key}`}
        style={[look.fold, m.body]}
        pointerEvents={on ? 'auto' : 'none'}
        accessibilityElementsHidden={!on}
        importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
      >
        <View style={look.inner} onLayout={m.onBodyLayout}>
          {typeof item.body === 'string' ? (
            <Text style={look.paragraph}>{item.body}</Text>
          ) : (
            item.body
          )}
        </View>
      </Animated.View>
    </View>
  );
};
