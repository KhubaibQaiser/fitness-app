'use client';

import {
  AlertBanner,
  Body,
  Card,
  FormField,
  GhostButton,
  Muted,
  OutlineButton,
  PageHeader,
  PrimaryButton,
  SectionTitle,
  StickyFormFooter,
  XStack,
} from '@gymos/ui';
import { useBackOr } from '../../../../../lib/use-back-navigation';
import { AppScreen } from '../../../../shell/app-screen';
import {
  FIELD_LABEL,
  INSTRUCTIONS_NOTE,
  NEWER_VERSION_NOTICE,
  PAGE_SUBTITLE,
  PAGE_TITLE,
  TOOLBAR,
} from '../../copy';
import { MarkdownSubsetPreview } from '../markdown-preview/markdown-preview';
import { useMealInstructionsEditor } from './use-meal-instructions-editor';

/** The loaded screen. */
export const MealInstructionsEditor = () => {
  const goBack = useBackOr('/settings');
  const { text, setDraft, save, submit, newerSaved } = useMealInstructionsEditor();

  const savedResult = save.data?.instructions;

  return (
    <AppScreen
      footer={
        <StickyFormFooter>
          <OutlineButton flex={1} onPress={goBack}>
            Cancel
          </OutlineButton>
          <PrimaryButton flex={1} disabled={save.isPending} onPress={submit}>
            {save.isPending ? 'Saving…' : 'Save'}
          </PrimaryButton>
        </StickyFormFooter>
      }
    >
      <PageHeader title={PAGE_TITLE} subtitle={PAGE_SUBTITLE} />

      <Card gap="3">
        <SectionTitle>Instructions</SectionTitle>
        <Muted fontSize={12}>{INSTRUCTIONS_NOTE}</Muted>
        <XStack gap="2" flexWrap="wrap">
          {TOOLBAR.map((tool) => (
            <GhostButton key={tool.label} onPress={() => setDraft(tool.snippet(text))}>
              {tool.label}
            </GhostButton>
          ))}
        </XStack>
        {newerSaved ? (
          <AlertBanner tone="warning" announce>
            {NEWER_VERSION_NOTICE}
          </AlertBanner>
        ) : null}
        <FormField
          label={FIELD_LABEL}
          value={text}
          onChangeText={setDraft}
          multiline
          numberOfLines={8}
          maxLength={2000}
          placeholder="e.g. Prefer high-protein breakfasts. Keep prep notes under 10 minutes. Use a warm, encouraging tone."
        />
      </Card>

      <Card gap="2">
        <SectionTitle>Preview</SectionTitle>
        {text.trim().length > 0 ? (
          <MarkdownSubsetPreview text={text} />
        ) : (
          <Muted fontSize={13}>Nothing to preview yet.</Muted>
        )}
      </Card>

      {save.isError ? (
        <Body color="danger" role="alert">
          {save.error.message}
        </Body>
      ) : null}

      {savedResult ? (
        <Card tone={savedResult.numericClaimWarning ? 'danger' : 'accent'} gap="2">
          <Body fontWeight="800">Saved</Body>
          {savedResult.numericClaimWarning ? (
            <Muted fontSize={12.5}>
              Your instructions mention numbers — GymOS never lets the AI state calories or macros,
              so this line may be ignored or cause the AI to fall back to plain meal names.
            </Muted>
          ) : null}
          {savedResult.changed ? (
            <Muted fontSize={12.5}>
              Applies starting with each client's next generated or regenerated plan. Existing
              draft/published plans keep their current narration until then — bulk-regenerating
              every client's plan at once isn't available yet; regenerate individual plans from each
              client's plan screen.
            </Muted>
          ) : (
            <Muted fontSize={12.5}>No change from your previous instructions.</Muted>
          )}
        </Card>
      ) : null}
    </AppScreen>
  );
};
