'use client';

import { View } from 'tamagui';
import { ClientHubHistory } from '../client-detail/client-hub-history';
import { ClientHubJourney } from '../client-detail/client-hub-journey';
import { ClientHubPlan } from '../client-detail/client-hub-plan';
import type { ClientPageModel } from './use-client-page';

/**
 * Journey, Plan and History until their own pull requests (the plan's PR 3 and PR 4): the shipped page's
 * section, unchanged, inside the new pane. Its actions open the existing screens.
 */
export const ClientPageOldSection = ({ m }: { m: ClientPageModel }) => {
  const d = m.data;
  if (d === undefined || m.view === null) return null;
  return (
    <View className="old in">
      {m.section === 'journey' ? (
        <ClientHubJourney
          clientId={m.clientId}
          client={d.client}
          goal={d.goal}
          latestWeightKg={d.latestWeightKg}
          vitals={m.vitals}
          checkIns={m.checkIns.items}
        />
      ) : m.section === 'plan' ? (
        <ClientHubPlan
          clientId={m.clientId}
          client={d.client}
          goal={d.goal}
          latestWeightKg={d.latestWeightKg}
          dietaryProfile={d.dietaryProfile}
          currentPlan={m.view.plan}
        />
      ) : (
        <ClientHubHistory
          clientId={m.clientId}
          isPending={m.checkIns.pending}
          isError={m.checkIns.failed}
          items={m.checkIns.items}
          onRetry={m.checkIns.retry}
        />
      )}
    </View>
  );
};
