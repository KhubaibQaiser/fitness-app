'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Badge,
  Body,
  Card,
  Check,
  ClipboardList,
  ErrorState,
  FormField,
  Muted,
  OutlineButton,
  PageHeader,
  PrimaryButton,
  Row,
  SectionTitle,
  StickyFormFooter,
  useFocusChain,
  XStack,
  YStack,
} from '@gymos/ui';
import { useApplyAdjustment, useCheckIn, useUpdateCheckIn } from '../../api';
import { useReadsFailed } from '../../lib/use-reads-failed';
import { MacroDonut, ProgressRing } from '../charts';
import { AppScreen } from '../shell/app-screen/app-screen';
import { useAppRouter } from '../shell/use-app-router';
import { adherenceBarTone, adherencePctToRating, adherenceRatingToPct } from './adherence';
import { CheckInDetailSkeleton } from './check-in-detail-skeleton';
import { shownVerdict } from './stored-verdict';
import { VERDICT_COPY } from './verdict-copy';

const asAdherence = (n: number | null): 1 | 2 | 3 | 4 | 5 | null =>
  n === 1 || n === 2 || n === 3 || n === 4 || n === 5 ? n : null;

const VERDICT_ICON_BG = {
  success: 'successMuted',
  warning: 'warningMuted',
  danger: 'dangerMuted',
  neutral: 'elevatedBg',
} as const;

const VERDICT_ICON_FG = {
  success: 'success',
  warning: 'statusWarningWashText',
  danger: 'danger',
  neutral: 'textMuted',
} as const;

/** View / edit a completed check-in and re-run the adaptive engine. */
export const CheckInDetailScreen = ({
  clientId,
  checkInId,
}: {
  clientId: string;
  checkInId: string;
}) => {
  const router = useAppRouter();
  const detail = useCheckIn(checkInId);
  const hasFailed = useReadsFailed(detail);
  const update = useUpdateCheckIn(clientId);
  const apply = useApplyAdjustment(clientId);

  const [weight, setWeight] = useState('');
  const [openedWeight, setOpenedWeight] = useState('');
  const [adherencePct, setAdherencePct] = useState('');
  const [notes, setNotes] = useState('');
  const [weightError, setWeightError] = useState<string | null>(null);
  // The re-run's verdict as the API returned it; checked with the stored one below.
  const [rerunVerdict, setRerunVerdict] = useState<unknown>(undefined);
  const [hydrated, setHydrated] = useState(false);
  const pctNum = Math.max(0, Math.min(100, Number(adherencePct) || 0));
  const barTone = adherenceBarTone(pctNum);
  const shown = useMemo(
    () =>
      detail.data === undefined ? undefined : shownVerdict(detail.data.engineOutput, rerunVerdict),
    [detail.data, rerunVerdict],
  );

  useEffect(() => {
    if (shown?.ok !== false) return;
    console.error('[checkIn.detail] verdict does not match the Verdict contract', {
      operation: 'checkIn.detail.verdict',
      checkInId,
      source: rerunVerdict === undefined ? 'stored' : 'rerun',
      issues: shown.issues,
    });
  }, [checkInId, rerunVerdict, shown]);

  useEffect(() => {
    if (!detail.data || hydrated) return;
    const row = detail.data;
    const storedWeight = row.weightKg != null ? String(row.weightKg) : '';
    setWeight(storedWeight);
    setOpenedWeight(storedWeight);
    const rating = asAdherence(row.adherenceRating);
    setAdherencePct(rating !== null ? String(adherenceRatingToPct(rating)) : '');
    setNotes(row.coachNotes ?? '');
    setHydrated(true);
  }, [detail.data, hydrated]);

  const submit = useCallback(() => {
    if (detail.data?.status !== 'COMPLETED' || update.isPending) return;
    if (weight !== '' && !(Number(weight) > 0)) {
      setWeightError('Enter a valid weight');
      return;
    }
    setWeightError(null);
    const hasPct = adherencePct.trim() !== '' && Number.isFinite(Number(adherencePct));
    update.mutate(
      {
        checkInId,
        input: {
          ...(weight !== ''
            ? { vitals: weight === openedWeight ? {} : { weightKg: Number(weight) } }
            : {}),
          ...(hasPct ? { adherenceRating: adherencePctToRating(Number(adherencePct)) } : {}),
          ...(notes.trim() !== '' ? { coachNotes: notes.trim() } : {}),
        },
      },
      {
        onSuccess: (data) => {
          setRerunVerdict(data.verdict);
          setOpenedWeight(weight);
          void detail.refetch();
        },
      },
    );
  }, [adherencePct, checkInId, detail, notes, openedWeight, update, weight]);

  const chain = useFocusChain(['weight', 'adherence', 'notes'], {
    onSubmit: submit,
    multiline: ['notes'],
  });

  if (detail.isPending) {
    return <CheckInDetailSkeleton clientId={clientId} />;
  }
  // A verdict that breaks the contract is bad data: show the error state, not a guess.
  if (hasFailed || detail.data === undefined || shown?.ok !== true) {
    return (
      <AppScreen>
        <ErrorState
          message="Could not load this check-in."
          retry={() => {
            // Drop a bad re-run result so the retry shows the freshly fetched stored verdict.
            setRerunVerdict(undefined);
            void detail.refetch();
          }}
        />
      </AppScreen>
    );
  }

  const checkIn = detail.data;
  const verdict = shown.verdict;
  const editable = checkIn.status === 'COMPLETED';
  const copy = verdict !== null ? VERDICT_COPY[verdict.type] : null;
  const narrative = verdict?.narrative;
  const displayTitle = narrative?.title ?? copy?.title ?? null;

  return (
    <AppScreen
      footer={
        <StickyFormFooter>
          <OutlineButton flex={1} onPress={() => router.replace(`/clients/${clientId}`)}>
            {editable ? 'Cancel' : 'Back'}
          </OutlineButton>
          {editable ? (
            <PrimaryButton flex={1} disabled={update.isPending} onPress={submit}>
              {update.isPending ? 'Re-running…' : 'Save & re-run'}
            </PrimaryButton>
          ) : null}
        </StickyFormFooter>
      }
    >
      <PageHeader
        title={`Check-in · ${checkIn.scheduledFor}`}
        subtitle={editable ? 'Edit inputs and re-run the engine' : `${checkIn.status}. View only`}
      />
      {chain.toolbar}

      {copy !== null && verdict !== null && displayTitle !== null ? (
        <Card
          gap="4"
          marginBottom="4"
          alignItems="center"
          tone={copy.tone === 'danger' ? 'danger' : 'default'}
        >
          <YStack
            width={72}
            height={72}
            borderRadius={999}
            backgroundColor={VERDICT_ICON_BG[copy.tone]}
            alignItems="center"
            justifyContent="center"
          >
            {copy.tone === 'success' ? (
              <Check size={32} color={VERDICT_ICON_FG[copy.tone]} />
            ) : copy.tone === 'neutral' ? (
              <ClipboardList size={32} color={VERDICT_ICON_FG[copy.tone]} />
            ) : (
              <AlertTriangle size={32} color={VERDICT_ICON_FG[copy.tone]} />
            )}
          </YStack>
          <YStack gap="3" width="100%" alignItems="stretch">
            <Row>
              <Body fontWeight="800" fontSize={17} flex={1}>
                {displayTitle}
              </Body>
              <Badge tone={copy.tone} label={verdict.type.replaceAll('_', ' ')} />
            </Row>
            {narrative !== undefined ? (
              <>
                <Body fontSize={14}>{narrative.coachSummary}</Body>
                <Muted>{narrative.clientSummary}</Muted>
              </>
            ) : null}
            {verdict.actualWeeklyDeltaKg !== undefined ? (
              <Muted>
                Actual {verdict.actualWeeklyDeltaKg} kg/wk vs expected{' '}
                {verdict.expectedWeeklyDeltaKg} kg/wk · confidence{' '}
                {(verdict.confidence * 100).toFixed(0)}%
              </Muted>
            ) : null}
            {narrative === undefined
              ? verdict.reasons.map((reason) => (
                  <Body key={reason} fontSize={14}>
                    • {reason}
                  </Body>
                ))
              : null}
            {verdict.type === 'ADJUST_TARGETS' && verdict.newTargets ? (
              <YStack gap="2">
                <SectionTitle>Proposed targets</SectionTitle>
                <Body fontWeight="700">
                  {verdict.newTargets.kcal} kcal (
                  {verdict.deltaKcalPerDay !== undefined && verdict.deltaKcalPerDay > 0 ? '+' : ''}
                  {verdict.deltaKcalPerDay} kcal/day)
                </Body>
                <Muted>
                  P {verdict.newTargets.proteinG}g · F {verdict.newTargets.fatG}g · C{' '}
                  {verdict.newTargets.carbsG}g
                </Muted>
                {editable ? (
                  <>
                    <PrimaryButton
                      disabled={apply.isPending}
                      onPress={() =>
                        apply.mutate(
                          { checkInId },
                          {
                            onSuccess: () => router.replace(`/clients/${clientId}/plan`),
                          },
                        )
                      }
                    >
                      {apply.isPending ? 'Re-solving plan…' : 'Apply and draft an adjusted plan'}
                    </PrimaryButton>
                    {apply.isError ? (
                      <Body color="danger" role="alert">
                        {apply.error.message}
                      </Body>
                    ) : null}
                  </>
                ) : null}
              </YStack>
            ) : null}
            {verdict.type === 'REFER_REVIEW' ? (
              <Body color="danger">
                Automatic adjustments are paused. Review the client before changing anything. This
                is not medical advice.
              </Body>
            ) : null}
          </YStack>
        </Card>
      ) : null}

      <Card gap="4">
        <FormField
          label="Weight"
          unit="kg"
          value={weight}
          onChangeText={(t) => {
            if (!editable) return;
            setWeight(t);
            setWeightError(null);
          }}
          placeholder="e.g. 84.2"
          inputMode="decimal"
          error={weightError}
          disabled={!editable}
          {...chain.bind('weight')}
        />

        <YStack gap="3">
          <FormField
            label="Plan adherence"
            unit="%"
            value={adherencePct}
            onChangeText={(t) => {
              if (!editable) return;
              setAdherencePct(t);
            }}
            placeholder="0–100"
            inputMode="numeric"
            disabled={!editable}
            {...chain.bind('adherence')}
          />
          <XStack alignItems="center" gap="3" justifyContent="space-between">
            <ProgressRing
              value={pctNum}
              size={88}
              label="adherence"
              tone={
                barTone === 'success'
                  ? 'success'
                  : barTone === 'warning'
                    ? 'warning'
                    : barTone === 'danger'
                      ? 'danger'
                      : 'primary'
              }
            />
            {verdict?.newTargets ? (
              <YStack flex={1} minWidth={0} maxWidth={220}>
                <MacroDonut
                  proteinG={verdict.newTargets.proteinG}
                  carbsG={verdict.newTargets.carbsG}
                  fatG={verdict.newTargets.fatG}
                  height={140}
                />
              </YStack>
            ) : null}
          </XStack>
        </YStack>

        <FormField
          label="Notes (optional)"
          value={notes}
          onChangeText={(t) => {
            if (!editable) return;
            setNotes(t);
          }}
          placeholder="Sleep, stress, travel, injuries…"
          multiline
          numberOfLines={3}
          disabled={!editable}
          {...chain.bind('notes')}
        />

        {update.isError ? (
          <Body color="danger" role="alert">
            {update.error.message}
          </Body>
        ) : null}
      </Card>
    </AppScreen>
  );
};
