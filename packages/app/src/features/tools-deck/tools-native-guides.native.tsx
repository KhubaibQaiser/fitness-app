import { Text, View } from 'react-native';
import { GdAccordion } from '../../glass-deck/gd-accordion/gd-accordion';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdSheet } from '../../glass-deck/gd-sheet.native';
import { TOOLS_GUIDE_LINKS } from '../tools/tools-guide-links';
import { ToolsNativeLinkRow } from './tools-native-link-row.native';
import { TOOLS_GUIDE_STEPS, type useToolsGuides } from './use-tools-guides';
import type { ToolsNativeLook } from './use-tools-native-look.native';

const [TARGETS, MEALS] = TOOLS_GUIDE_LINKS;

/**
 * Native: the guides panel (Tools 5.11) in the shared sheet: the targets guide's five steps as the accordion,
 * one open at a time, then the link rows to the two guide screens; the in-flow note when the screen's load
 * failed (open point 3). Web: `tools-guides.tsx`.
 */
export const ToolsNativeGuides = ({
  g,
  look,
  failed,
  retry,
}: {
  g: ReturnType<typeof useToolsGuides>;
  look: ToolsNativeLook;
  failed: boolean;
  retry: () => void;
}) => {
  const heading = [look.label, { marginTop: 12, marginBottom: 4 }];
  return (
    <GdSheet open={g.open} onClose={g.hide} title="Guides" closeName="Close guides">
      {failed ? (
        <GdEmptyNote
          icon="alert"
          title="Can't load the guides"
          line="Check your connection, then try again."
          action={{ label: 'Try again', onPress: retry }}
        />
      ) : (
        <View>
          <Text role="heading" style={[heading, { marginTop: 4 }]}>
            {TARGETS.title}
          </Text>
          <GdAccordion items={TOOLS_GUIDE_STEPS} open={g.step} onToggle={g.toggle} />
          <ToolsNativeLinkRow
            look={look}
            title="Open the full guide"
            subtitle={TARGETS.subtitle}
            rule
            onPress={() => g.go(TARGETS.href)}
          />
          <Text role="heading" style={heading}>
            Meal planner
          </Text>
          <ToolsNativeLinkRow
            look={look}
            title={MEALS.title}
            subtitle={MEALS.subtitle}
            onPress={() => g.go(MEALS.href)}
          />
        </View>
      )}
    </GdSheet>
  );
};
