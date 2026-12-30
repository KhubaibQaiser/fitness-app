'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdIconButton } from '../../../glass-deck/gd-icon-button';

/**
 * The head (Tools 5.1, 5.10): the title, the round help button that opens the guides, and on desktop the line
 * under the title. The help button is far glass with no edge or shadow (shared 9.41, the stylesheet's `.hb`).
 */
export const ToolsHead = ({
  titleId,
  guidesOpen,
  onGuides,
}: {
  titleId: string;
  guidesOpen: boolean;
  onGuides: () => void;
}) => (
  <View testID="tools-block-head" className="head">
    <Text render="h1" id={titleId} className="h1">
      Tools
    </Text>
    <View className="hb">
      <GdIconButton name="Guides" seat={44} popup={{ open: guidesOpen }} onPress={onGuides}>
        <GdIcon name="help" color="currentColor" />
      </GdIconButton>
    </View>
    <Text render="p" className="date">
      Calculators and guides
    </Text>
  </View>
);
