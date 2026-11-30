'use client';

import { Input } from 'tamagui';
import { GlassSurface } from '@gymos/platform';
import { GhostButton, Icon, Search, Skeleton, Text, XStack, YStack } from '@gymos/ui';
import { PaletteOption } from './palette-option';
import { useCommandPalette } from './use-command-palette';

const NAME = 'Search clients and actions';

/**
 * The `⌘K` palette (F6 requirement 1, O71): a solid raised surface, 640 px wide, over F3's glass scrim.
 * Arrows move, Enter opens, Escape closes; focus stays in the input with `aria-activedescendant`.
 */
export const CommandPalette = ({ onClose }: { onClose: () => void }) => {
  const p = useCommandPalette(onClose);
  const row = (kind: 'client' | 'action') =>
    p.options
      .filter((o) => o.kind === kind)
      .map((o) => (
        <PaletteOption
          key={o.id}
          domId={`${p.listId}-${o.id}`}
          option={o}
          selected={o.id === p.activeOptionId}
          onChoose={p.choose}
        />
      ));
  const heading = (label: string) => (
    <Text
      fontSize={12}
      fontWeight="600"
      color="fgSecondary"
      paddingHorizontal="6"
      paddingVertical="2"
    >
      {label}
    </Text>
  );
  const clients = row('client');

  return (
    <YStack position="fixed" top={0} bottom={0} start={0} end={0} zIndex={1000} alignItems="center">
      <GlassSurface
        surface="paletteScrim"
        overlay="palette"
        position="absolute"
        top={0}
        bottom={0}
        start={0}
        end={0}
        onPress={onClose}
      />
      <YStack
        id={p.dialogId}
        role="dialog"
        aria-modal
        aria-label={NAME}
        width={640}
        maxWidth="92%"
        marginTop={96}
        backgroundColor="bgRaised"
        borderRadius={16}
        borderWidth={1}
        borderColor="borderSubtle"
        overflow="hidden"
        boxShadow="0 24px 48px rgba(0,0,0,0.24)"
      >
        <XStack
          alignItems="center"
          gap="2"
          paddingHorizontal="4"
          borderBottomWidth={1}
          borderBottomColor="borderSubtle"
        >
          <Icon icon={Search} size={20} color="fgSecondary" />
          <Input
            // The ring sits inside the field, so the dialog's top edge can't clip it (N9).
            className="gymos-palette-input"
            flex={1}
            borderWidth={0}
            backgroundColor="transparent"
            minHeight={56}
            fontSize={16}
            color="fgPrimary"
            placeholderTextColor="fgSecondary"
            autoFocus
            value={p.query}
            onChangeText={p.setQuery}
            placeholder={NAME}
            aria-label={NAME}
            role="combobox"
            aria-expanded
            aria-autocomplete="list"
            aria-controls={p.listId}
            aria-activedescendant={p.activeId}
            onKeyDown={(e) => p.onKey(e.key, () => e.preventDefault())}
          />
        </XStack>
        <YStack
          id={p.listId}
          // Tamagui's Role type lacks listbox; the web DOM takes it as is (combobox pattern).
          {...({ role: 'listbox' } as object)}
          aria-label="Results"
          paddingVertical="2"
          maxHeight={440}
          overflow="scroll"
        >
          {p.status === 'loading' ? (
            <YStack
              role="status"
              aria-label="Searching clients"
              gap="2"
              paddingHorizontal="6"
              paddingVertical="2"
            >
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={32} />
              ))}
            </YStack>
          ) : null}
          {p.status === 'error' ? (
            <YStack
              role="alert"
              gap="2"
              paddingHorizontal="6"
              paddingVertical="2"
              alignItems="flex-start"
            >
              <Text color="fgPrimary">Couldn’t search clients.</Text>
              <GhostButton onPress={p.retry}>Try again</GhostButton>
            </YStack>
          ) : null}
          {p.status === 'empty' ? (
            <Text color="fgPrimary" paddingHorizontal="6" paddingVertical="3">
              No clients match “{p.query.trim()}”
            </Text>
          ) : null}
          {clients.length > 0
            ? heading(p.status === 'recent' ? 'Recent clients' : 'Clients')
            : null}
          {clients}
          {heading('Actions')}
          {row('action')}
        </YStack>
      </YStack>
    </YStack>
  );
};
