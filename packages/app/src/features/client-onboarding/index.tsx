'use client';

import { Body, Card, PageHeader, YStack } from '@gymos/ui';
import { useMe, useOnboardClient, usePublicConfig } from '../../api';
import { defaultCountryFrom, unitPrefsFrom } from '../../lib/unit-prefs';
import { AppScreen } from '../shell/app-screen/app-screen';
import { useAppRouter } from '../shell/use-app-router';
import { onboardFailureWords } from './onboard-failure-words';
import { OnboardingFooter } from './onboarding-footer';
import { buildOnboardPayload } from './onboarding-payload';
import { buildOnboardingPreview } from './onboarding-preview';
import { OnboardingProgress } from './onboarding-progress';
import { STEP_META } from './onboarding-types';
import { StepBody } from './step-body';
import { StepContact } from './step-contact';
import { StepDiet } from './step-diet';
import { StepGoal } from './step-goal';
import { StepHeight } from './step-height';
import { StepIdentity } from './step-identity';
import { StepMedical } from './step-medical';
import { StepSign } from './step-sign';
import { useOnboardingDraft } from './use-onboarding-draft';
import { validateStep } from './validate-step';

/** Full-screen multi-step client onboarding wizard. */
export const ClientOnboardingScreen = () => {
  const router = useAppRouter();
  const onboard = useOnboardClient();
  const me = useMe();
  const config = usePublicConfig();
  const { draft, patch, stepIndex, setStepIndex, errors, setErrors, clearError } =
    useOnboardingDraft();

  const prefs = unitPrefsFrom(me.data, config.data);
  const defaultCountry = defaultCountryFrom(me.data, config.data);
  const preview = buildOnboardingPreview(draft, prefs, config.data);
  const isLast = stepIndex === STEP_META.length - 1;
  const meta = STEP_META[stepIndex];
  const stepId = meta?.id;

  const goNext = () => {
    if (stepId === undefined) return;
    const nextErrors = validateStep(stepId, draft, prefs, defaultCountry);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    if (!isLast) {
      setStepIndex((i) => i + 1);
      return;
    }

    if (onboard.isPending) return;
    const payload = buildOnboardPayload(draft, prefs, defaultCountry, new Date().toISOString());
    if (payload === null) return;

    onboard.mutate(payload, {
      onSuccess: (result) => router.replace(`/clients/${result.client.id}`),
    });
  };

  return (
    <AppScreen
      footer={
        <OnboardingFooter
          canGoBack={stepIndex > 0}
          isLast={isLast}
          pending={onboard.isPending}
          onBack={() => {
            setErrors({});
            setStepIndex((i) => Math.max(0, i - 1));
          }}
          onNext={goNext}
        />
      }
    >
      <PageHeader title={meta?.title ?? 'Onboarding'} subtitle="New client" />
      <OnboardingProgress stepIndex={stepIndex} />

      {stepId === 'sign' ? (
        <YStack gap="4">
          <StepSign
            draft={draft}
            errors={errors}
            prefs={prefs}
            preview={preview}
            onPatch={patch}
            onClearError={clearError}
          />
          {onboard.isError ? (
            <Body color="danger" role="alert">
              {onboardFailureWords(onboard.error)}
            </Body>
          ) : null}
        </YStack>
      ) : (
        <Card gap="4">
          {stepId === 'identity' ? (
            <StepIdentity
              draft={draft}
              errors={errors}
              onPatch={patch}
              onClearError={clearError}
              onComplete={goNext}
            />
          ) : null}
          {stepId === 'height' ? (
            <StepHeight
              draft={draft}
              errors={errors}
              prefs={prefs}
              onPatch={patch}
              onClearError={clearError}
              onComplete={goNext}
            />
          ) : null}
          {stepId === 'contact' ? (
            <StepContact
              draft={draft}
              errors={errors}
              defaultCountry={defaultCountry}
              onPatch={patch}
              onClearError={clearError}
              onComplete={goNext}
            />
          ) : null}
          {stepId === 'body' ? (
            <StepBody
              draft={draft}
              errors={errors}
              prefs={prefs}
              onPatch={patch}
              onClearError={clearError}
              onComplete={goNext}
            />
          ) : null}
          {stepId === 'goal' ? (
            <StepGoal
              draft={draft}
              errors={errors}
              prefs={prefs}
              onPatch={patch}
              onClearError={clearError}
              onComplete={goNext}
            />
          ) : null}
          {stepId === 'medical' ? <StepMedical draft={draft} onPatch={patch} /> : null}
          {stepId === 'diet' ? <StepDiet draft={draft} onPatch={patch} /> : null}
          {onboard.isError ? (
            <Body color="danger" role="alert">
              {onboardFailureWords(onboard.error)}
            </Body>
          ) : null}
        </Card>
      )}
    </AppScreen>
  );
};
