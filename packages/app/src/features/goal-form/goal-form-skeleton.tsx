'use client';

import {
  Card,
  GhostButton,
  Muted,
  OutlineButton,
  PageHeader,
  PrimaryButton,
  SkeletonRegion,
  StickyFormFooter,
} from '@gymos/ui';
import { Link } from '../../lib/link';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { AppScreen } from '../shell/app-screen/app-screen';
import { GOAL_FIELDS_START, GoalFields } from './goal-fields';
import { GOAL_FORM_FOOTNOTE, GOAL_FORM_SUBTITLE } from './goal-form-copy';
import { useGoalFormSkeleton } from './use-goal-form-skeleton';

/**
 * Twin of GoalFormScreen before the client's data lands: the same form, empty, with Create goal off. It is the
 * route's `loading.tsx` in the static shell, where the client id is not known yet (ADR-0028 W4); the page replaces
 * it once it hydrates.
 */
export const GoalFormSkeleton = () => {
  const { goBack, chain, ignore } = useGoalFormSkeleton();
  return (
    <AppScreen
      footer={
        <StickyFormFooter>
          <OutlineButton flex={1} onPress={goBack}>
            Cancel
          </OutlineButton>
          <PrimaryButton flex={1} disabled>
            Create goal
          </PrimaryButton>
        </StickyFormFooter>
      }
    >
      <SkeletonRegion label="Loading goal" gap="4">
        <PageHeader
          title="Set goal"
          subtitle={GOAL_FORM_SUBTITLE}
          action={
            <Link href="/settings/nutrition">
              <GhostButton>How it works</GhostButton>
            </Link>
          }
        />
        <Card gap="4">
          {chain.toolbar}
          <GoalFields
            value={GOAL_FIELDS_START}
            errors={{}}
            prefs={unitPrefsFrom()}
            onChange={ignore}
            onClearError={ignore}
            bind={chain.bind}
          />
          <Muted fontSize={12}>{GOAL_FORM_FOOTNOTE}</Muted>
        </Card>
      </SkeletonRegion>
    </AppScreen>
  );
};
