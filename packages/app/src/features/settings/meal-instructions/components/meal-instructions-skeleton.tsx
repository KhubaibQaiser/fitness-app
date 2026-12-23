'use client';

import {
  Card,
  FormField,
  GhostButton,
  Muted,
  OutlineButton,
  PageHeader,
  PrimaryButton,
  SectionTitle,
  Skeleton,
  SkeletonRegion,
  StickyFormFooter,
  XStack,
  YStack,
} from '@gymos/ui';
import { useBackOr } from '../../../../lib/use-back-navigation';
import { AppScreen } from '../../../shell/app-screen';
import { FIELD_LABEL, INSTRUCTIONS_NOTE, PAGE_SUBTITLE, PAGE_TITLE, TOOLBAR } from '../copy';

/**
 * Twin of MealInstructionsEditor: the heading as it is, then the cards with the toolbar and the field as their
 * own disabled chrome under the pulse (their height differs by platform and pointer, so no number is guessed),
 * Save off. The cards are placeholders, so assistive technology gets the loading label and not their insides.
 */
export const MealInstructionsSkeleton = () => {
  const goBack = useBackOr('/settings');

  return (
    <AppScreen
      footer={
        <StickyFormFooter>
          <OutlineButton flex={1} onPress={goBack}>
            Cancel
          </OutlineButton>
          <PrimaryButton flex={1} disabled>
            Save
          </PrimaryButton>
        </StickyFormFooter>
      }
    >
      <PageHeader title={PAGE_TITLE} subtitle={PAGE_SUBTITLE} />

      <SkeletonRegion label="Loading meal instructions">
        {/* The screen's own gap, so the cards sit where the loaded ones do. */}
        <YStack aria-hidden gap="4">
          <Card gap="3">
            <SectionTitle>Instructions</SectionTitle>
            <Muted fontSize={12}>{INSTRUCTIONS_NOTE}</Muted>
            <XStack gap="2" flexWrap="wrap">
              {TOOLBAR.map((tool) => (
                <Skeleton key={tool.label}>
                  <GhostButton disabled>{tool.label}</GhostButton>
                </Skeleton>
              ))}
            </XStack>
            <Skeleton width="100%">
              <FormField
                label={FIELD_LABEL}
                value=""
                onChangeText={() => undefined}
                multiline
                numberOfLines={8}
                disabled
              />
            </Skeleton>
          </Card>

          <Card gap="2">
            <SectionTitle>Preview</SectionTitle>
            <Skeleton width="60%" height={18} />
          </Card>
        </YStack>
      </SkeletonRegion>
    </AppScreen>
  );
};
