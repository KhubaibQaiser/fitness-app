'use client';

import { FormField, PhoneField, useFocusChain, YStack } from '@gymos/ui';
import { PHONE_COUNTRIES } from '../../lib/phone';
import type { OnboardingDraft } from './onboarding-types';
import { usePhoneField } from './use-phone-field';

export const StepContact = ({
  draft,
  errors,
  defaultCountry,
  onPatch,
  onClearError,
  onComplete,
}: {
  draft: OnboardingDraft;
  errors: Record<string, string>;
  defaultCountry: string;
  onPatch: (partial: Partial<OnboardingDraft>) => void;
  onClearError: (key: string) => void;
  onComplete: () => void;
}) => {
  const chain = useFocusChain(['phone', 'email'], { onSubmit: onComplete });
  const phone = usePhoneField({
    phone: draft.phone,
    defaultCountry,
    onPhone: (next) => {
      onPatch({ phone: next });
      onClearError('phone');
    },
  });

  return (
    <YStack gap="4">
      {chain.toolbar}
      <PhoneField
        label="WhatsApp number"
        countries={PHONE_COUNTRIES}
        {...phone}
        required
        error={errors.phone ?? null}
        hint="Preferred contact channel"
        field={chain.bind('phone')}
      />
      <FormField
        label="Email"
        value={draft.email}
        onChangeText={(t) => {
          onPatch({ email: t });
          onClearError('email');
        }}
        placeholder="optional@email.com"
        inputMode="email"
        autoCapitalize="none"
        error={errors.email ?? null}
        hint="Optional"
        {...chain.bind('email')}
      />
    </YStack>
  );
};
