'use client';

import {
  Card,
  FormSection,
  Muted,
  OutlineButton,
  PageHeader,
  PrimaryButton,
  Skeleton,
  SkeletonRegion,
  StickyFormFooter,
  Text,
  XStack,
  YStack,
} from '@gymos/ui';
import { useBackOr } from '../../lib/use-back-navigation';
import { AppScreen } from '../shell/app-screen/app-screen';

const FieldBone = ({ label, unit }: { label: string; unit: string }) => (
  <YStack gap="1-5" width="100%">
    <Text
      fontFamily="heading"
      fontWeight="500"
      fontSize={12}
      color="textMuted"
      textTransform="uppercase"
      letterSpacing="0.8px"
    >
      {label}
    </Text>
    <XStack position="relative" alignItems="center" width="100%">
      <Skeleton width="100%" height={48} />
      <Text
        position="absolute"
        end={12}
        fontFamily="mono"
        fontSize={14}
        color="textMuted"
        pointerEvents="none"
      >
        {unit}
      </Text>
    </XStack>
  </YStack>
);

const BODY = [
  { label: 'Weight', unit: 'kg' },
  { label: 'Body fat', unit: '%' },
] as const;

const MEASURE = [
  { label: 'Waist', unit: 'cm' },
  { label: 'Chest', unit: 'cm' },
  { label: 'Hip', unit: 'cm' },
  { label: 'Arm', unit: 'cm' },
  { label: 'Thigh', unit: 'cm' },
] as const;

const CARDIO = [
  { label: 'Resting HR', unit: 'bpm' },
  { label: 'BP systolic', unit: 'mmHg' },
  { label: 'BP diastolic', unit: 'mmHg' },
] as const;

/**
 * Twin of VitalsEntryScreen — static labels, 48px inputs, sticky footer. Without `clientId` it is the route's
 * `loading.tsx` in the static shell, where the id is not known yet (ADR-0028 W4): the same pixels, and the page
 * replaces it once it hydrates.
 */
export const VitalsEntrySkeleton = ({ clientId }: { clientId?: string }) => {
  const goBack = useBackOr(clientId === undefined ? '/clients' : `/clients/${clientId}`);

  return (
    <AppScreen
      footer={
        <StickyFormFooter>
          <OutlineButton flex={1} onPress={goBack}>
            Cancel
          </OutlineButton>
          <PrimaryButton flex={1} disabled>
            Save measurements
          </PrimaryButton>
        </StickyFormFooter>
      }
    >
      <SkeletonRegion label="Loading vitals" gap="4">
        <PageHeader
          title="Record vitals"
          subtitle="Fill only what you measured. History is never overwritten."
        />
        <Card gap="4">
          <FormSection title="Body composition">
            {BODY.map((field) => (
              <FieldBone key={field.label} {...field} />
            ))}
          </FormSection>
        </Card>
        <Card gap="4">
          <FormSection title="Circumferences">
            {MEASURE.map((field) => (
              <FieldBone key={field.label} {...field} />
            ))}
          </FormSection>
        </Card>
        <Card gap="4">
          <FormSection title="Cardio">
            {CARDIO.map((field) => (
              <FieldBone key={field.label} {...field} />
            ))}
          </FormSection>
        </Card>
        <Muted fontSize={12}>Empty fields are skipped. Prior values are never overwritten.</Muted>
      </SkeletonRegion>
    </AppScreen>
  );
};
