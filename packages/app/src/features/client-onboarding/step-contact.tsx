'use client';

import { FormField, PhoneField, useFocusChain, YStack } from '@gymos/ui';
import {
  isCountryCode,
  joinPhone,
  PHONE_COUNTRIES,
  splitPhone,
  type CountryCode,
} from '../../lib/phone';
import type { OnboardingDraft } from './onboarding-types';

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
  const fallback: CountryCode = isCountryCode(defaultCountry) ? defaultCountry : 'PK';
  const { country, number } = splitPhone(draft.phone, fallback);
  const patchPhone = (nextCountry: CountryCode, nextNumber: string) => {
    onPatch({ phone: joinPhone(nextCountry, nextNumber, fallback) });
    onClearError('phone');
  };

  return (
    <YStack gap="4">
      {chain.toolbar}
      <PhoneField
        label="WhatsApp number"
        countries={PHONE_COUNTRIES}
        country={country}
        onCountryChange={(code) => {
          if (isCountryCode(code)) patchPhone(code, number);
        }}
        number={number}
        onNumberChange={(text) => patchPhone(country, text)}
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
