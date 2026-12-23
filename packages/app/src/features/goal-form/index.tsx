'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@gymos/contracts';
import { formatWeight } from '@gymos/core/units';
import {
  AlertBanner,
  Body,
  Card,
  GhostButton,
  Muted,
  OutlineButton,
  PageHeader,
  PrimaryButton,
  StickyFormFooter,
  useFocusChain,
} from '@gymos/ui';
import { useClientDetail, useMe, usePublicConfig, useSaveActiveGoal } from '../../api';
import { ACTIVITY_LEVELS, type ActivityLevelValue } from '../../lib/activity-levels';
import { weeklyDeltaKgFromPublicConfig } from '../../lib/goal-pace';
import { ageYearsFromDob } from '../../lib/goal-preview';
import { Link } from '../../lib/link';
import { buildPaceControlView } from '../../lib/pace-control';
import { unitPrefsFrom } from '../../lib/unit-prefs';
import { useBackOr } from '../../lib/use-back-navigation';
import { resolveWeightKg } from '../client-onboarding/validate-step';
import { AppScreen } from '../shell/app-screen';
import { useAppRouter } from '../shell/use-app-router';
import { GOAL_FIELDS_START, GoalFields, type GoalFieldsValue } from './goal-fields';
import { GOAL_FORM_FOOTNOTE, GOAL_FORM_SUBTITLE, goalFormPaceHint } from './goal-form-copy';

const activityLevelFrom = (value: number | null): ActivityLevelValue =>
  ACTIVITY_LEVELS.find((option) => Number(option.value) === value)?.value ?? '1.55';

/** Goal setup/edit — presets in, deterministic Layer-1 targets out. */
export const GoalFormScreen = ({ clientId }: { clientId: string }) => {
  const router = useAppRouter();
  const goBack = useBackOr(`/clients/${clientId}`);
  const detail = useClientDetail(clientId);
  const me = useMe();
  const config = usePublicConfig();
  const save = useSaveActiveGoal(clientId);
  const initialized = useRef(false);
  const prefs = unitPrefsFrom(me.data, config.data);
  const [value, setValue] = useState<GoalFieldsValue>(GOAL_FIELDS_START);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (
      initialized.current ||
      detail.data === undefined ||
      me.data === undefined ||
      config.data === undefined
    ) {
      return;
    }
    const goal = detail.data.goal;
    const latestWeightKg = detail.data.latestWeightKg;
    setValue({
      activityLevel: activityLevelFrom(detail.data.client.activityLevel),
      goalPreset: goal?.preset ?? 'LOSE',
      goalRate: goal?.rate ?? 'STANDARD',
      startWeightKg:
        goal !== null
          ? String(formatWeight(goal.startWeightKg, prefs.weight).value)
          : latestWeightKg !== null
            ? String(formatWeight(latestWeightKg, prefs.weight).value)
            : '',
      targetWeightKg:
        goal?.targetWeightKg !== null && goal?.targetWeightKg !== undefined
          ? String(formatWeight(goal.targetWeightKg, prefs.weight).value)
          : '',
      targetKcal: goal?.targetKcal ?? goal?.initialTargets?.kcal ?? null,
    });
    initialized.current = true;
  }, [config.data, detail.data, me.data, prefs.weight]);

  const medicalFlags = detail.data?.client.medicalFlags ?? null;
  const medicalParts: string[] = [];
  if (medicalFlags?.pregnant === true) medicalParts.push('pregnancy noted');
  if (medicalFlags?.physicianClearanceRequired === true) {
    medicalParts.push('physician clearance required');
  }
  const conditions = medicalFlags?.conditions ?? [];
  if (conditions.length > 0) medicalParts.push(conditions.join(', '));
  const medicalSummary = medicalParts.length > 0 ? medicalParts.join(' · ') : null;
  const isEditing = detail.data?.goal !== null && detail.data?.goal !== undefined;

  const clearError = (key: string) => {
    setErrors((current) => {
      if (!(key in current)) return current;
      const { [key]: _removed, ...rest } = current;
      return rest;
    });
  };

  const submit = () => {
    const startWeightKg = resolveWeightKg(value.startWeightKg, prefs);
    const targetWeightKg = resolveWeightKg(value.targetWeightKg, prefs);
    const nextErrors: Record<string, string> = {};
    if (startWeightKg === null || startWeightKg < 20 || startWeightKg > 400) {
      nextErrors.startWeightKg = 'Enter a starting weight between 20 and 400 kg equivalent';
    }
    if (targetWeightKg === null || targetWeightKg < 20 || targetWeightKg > 400) {
      nextErrors.targetWeightKg = 'Enter a target weight between 20 and 400 kg equivalent';
    }
    if (Object.keys(nextErrors).length > 0 || startWeightKg === null || targetWeightKg === null) {
      setErrors(nextErrors);
      return;
    }
    if (save.isPending) return;
    setErrors({});
    save.mutate(
      {
        activityLevel: Number(value.activityLevel) as 1.2 | 1.375 | 1.55 | 1.725 | 1.9,
        preset: value.goalPreset,
        rate: value.goalRate,
        startWeightKg,
        targetWeightKg,
        ...(value.targetKcal !== null ? { targetKcal: value.targetKcal } : {}),
      },
      {
        onSuccess: () => router.replace(`/clients/${clientId}`),
        onError: (error) => {
          setErrors({
            form:
              error instanceof ApiError && error.code === 'NUTRITION_REFUSAL'
                ? 'These settings cannot fit minimum protein and fat at a safe calorie target. Choose a gentler rate or review body-weight inputs.'
                : error instanceof ApiError && error.code === 'CLIENT_PROFILE_INCOMPLETE'
                  ? 'Complete the client profile first (height and activity).'
                  : error.message,
          });
        },
      },
    );
  };

  const chain = useFocusChain(['startWeightKg', 'targetWeightKg'], { onSubmit: submit });

  const client = detail.data?.client;
  const startKg = resolveWeightKg(value.startWeightKg, prefs);
  // No real age (no date of birth on file), no pace figures: never an assumed age (#595).
  const ageYears = ageYearsFromDob(client?.dob);
  const pace =
    client?.heightCm != null && startKg !== null && ageYears !== null
      ? buildPaceControlView({
          sex: client.sex,
          ageYears,
          heightCm: client.heightCm,
          weightKg: startKg,
          activity: Number(value.activityLevel) as 1.2 | 1.375 | 1.55 | 1.725 | 1.9,
          preset: value.goalPreset,
          rate: value.goalRate,
          ...(value.targetKcal !== null ? { targetKcal: value.targetKcal } : {}),
          weeklyDeltaForRate: (rate) =>
            weeklyDeltaKgFromPublicConfig(config.data, value.goalPreset, rate),
        })
      : null;

  return (
    <AppScreen
      footer={
        <StickyFormFooter>
          <OutlineButton flex={1} onPress={goBack}>
            Cancel
          </OutlineButton>
          <PrimaryButton
            flex={1}
            disabled={!initialized.current || save.isPending}
            onPress={submit}
          >
            {save.isPending ? 'Computing targets…' : isEditing ? 'Save changes' : 'Create goal'}
          </PrimaryButton>
        </StickyFormFooter>
      }
    >
      <PageHeader
        title={isEditing ? 'Edit goal' : 'Set goal'}
        subtitle={GOAL_FORM_SUBTITLE}
        action={
          <Link href="/settings/nutrition">
            <GhostButton>How it works</GhostButton>
          </Link>
        }
      />
      {medicalSummary !== null ? (
        <AlertBanner tone="warning" title="Medical flags on file">
          {medicalSummary}. Use clinical judgment. GymOS is not medical advice.
        </AlertBanner>
      ) : null}
      <Card gap="4">
        {chain.toolbar}
        <GoalFields
          value={value}
          errors={errors}
          prefs={prefs}
          onChange={(partial) => setValue((current) => ({ ...current, ...partial }))}
          onClearError={clearError}
          bind={chain.bind}
          pace={pace}
          paceHint={client === undefined ? undefined : goalFormPaceHint(client.dob)}
        />

        {errors.form ? (
          <Body color="danger" role="alert">
            {errors.form}
          </Body>
        ) : null}

        <Muted fontSize={12}>{GOAL_FORM_FOOTNOTE}</Muted>
      </Card>
    </AppScreen>
  );
};
