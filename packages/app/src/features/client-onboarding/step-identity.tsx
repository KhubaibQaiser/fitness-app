'use client';

import { DateField, FormField, SegmentedControl, useFocusChain, YStack } from '@gymos/ui';
import type { OnboardingDraft } from './onboarding-types';
import { useDobBounds } from './use-dob-bounds';

export const StepIdentity = ({
  draft,
  errors,
  onPatch,
  onClearError,
  onComplete,
}: {
  draft: OnboardingDraft;
  errors: Record<string, string>;
  onPatch: (partial: Partial<OnboardingDraft>) => void;
  onClearError: (key: string) => void;
  onComplete: () => void;
}) => {
  const chain = useFocusChain(['name'], { onSubmit: onComplete });
  const dob = useDobBounds();

  return (
    <YStack gap="4">
      {chain.toolbar}
      <FormField
        label="Full name"
        value={draft.name}
        onChangeText={(t) => {
          onPatch({ name: t });
          onClearError('name');
        }}
        placeholder="e.g. Adnan Khan"
        autoComplete="name"
        autoCapitalize="words"
        required
        error={errors.name ?? null}
        {...chain.bind('name')}
      />

      <YStack gap="2">
        <SegmentedControl
          ariaLabel="Gender"
          options={[
            { value: 'M', label: 'Male' },
            { value: 'F', label: 'Female' },
          ]}
          value={draft.sex}
          onChange={(sex) => onPatch({ sex })}
        />
      </YStack>

      <DateField
        label="Date of birth"
        value={draft.dob}
        onChange={(dob) => {
          onPatch({ dob });
          onClearError('dob');
        }}
        {...(dob === null ? {} : { maxDate: dob.max, minDate: dob.min })}
        error={errors.dob ?? null}
        hint="Optional: Age 30 assumed for targets until set"
      />
    </YStack>
  );
};
