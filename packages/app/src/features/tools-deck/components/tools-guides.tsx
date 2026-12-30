'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdAccordion } from '../../../glass-deck/gd-accordion/gd-accordion';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import { GdSheet } from '../../../glass-deck/gd-sheet/gd-sheet';
import { TOOLS_GUIDE_LINKS } from '../../tools/tools-guide-links';
import { TOOLS_GUIDE_STEPS, type useToolsGuides } from '../use-tools-guides';

const [TARGETS, MEALS] = TOOLS_GUIDE_LINKS;

/**
 * The guides panel (Tools 5.11): the shared sheet with the five steps of the targets guide as an accordion, one
 * open at a time, then the link rows to the two guide screens. When the screen's load failed it shows the
 * in-flow note instead (open point 3).
 */
export const ToolsGuides = ({
  g,
  failed,
  retry,
}: {
  g: ReturnType<typeof useToolsGuides>;
  failed: boolean;
  retry: () => void;
}) => (
  <GdSheet
    open={g.open}
    onClose={g.hide}
    title="Guides"
    closeName="Close guides"
    initialFocus={g.firstFocus}
  >
    <View className="gd-tools-guides">
      {failed ? (
        <GdEmptyNote
          icon="alert"
          title="Can't load the guides"
          line="Check your connection, then try again."
          action={{ label: 'Try again', onPress: retry }}
        />
      ) : (
        <>
          <Text render="h3" className="gh">
            {TARGETS.title}
          </Text>
          <GdAccordion
            items={TOOLS_GUIDE_STEPS}
            open={g.step}
            onToggle={g.toggle}
            openRef={g.openHeader}
          />
          <button type="button" className="lr rl" onClick={() => g.go(TARGETS.href)}>
            <span className="tx">
              <b>Open the full guide</b>
              <small>{TARGETS.subtitle}</small>
            </span>
            <GdIcon name="rightArrow" color="currentColor" />
          </button>
          <Text render="h3" className="gh">
            Meal planner
          </Text>
          <button type="button" className="lr" onClick={() => g.go(MEALS.href)}>
            <span className="tx">
              <b>{MEALS.title}</b>
              <small>{MEALS.subtitle}</small>
            </span>
            <GdIcon name="rightArrow" color="currentColor" />
          </button>
        </>
      )}
    </View>
  </GdSheet>
);
