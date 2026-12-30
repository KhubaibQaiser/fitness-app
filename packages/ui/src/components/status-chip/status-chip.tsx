import { Text, XStack } from 'tamagui';
import { TYPE_ROLE_STYLES } from '../typography';
import { GLYPHS, TONES, type StatusChipIcon, type StatusChipTone } from './status-chip-tokens';

/**
 * A status chip: icon plus word in the chip role, 12/16 at 600 (O66). Text only for assistive technology:
 * the words carry the meaning and the icon is hidden. The draft chip has a dashed border and a pencil.
 * `id` lets a row's name link point at the chip with `aria-describedby` (F5c).
 */
export const StatusChip = ({
  tone,
  label,
  icon,
  id,
}: {
  tone: StatusChipTone;
  label: string;
  icon?: StatusChipIcon;
  id?: string;
}) => {
  const t = TONES[tone];
  const Glyph = icon ? GLYPHS[icon] : t.glyph;
  return (
    <XStack
      {...(id !== undefined && { id })}
      alignSelf="flex-start"
      alignItems="center"
      gap={6}
      height={24}
      paddingHorizontal={tone === 'calm' ? 0 : 8}
      borderRadius={6}
      borderWidth={tone === 'calm' ? 0 : 1}
      borderStyle={tone === 'draft' ? 'dashed' : 'solid'}
      borderColor={t.border}
      backgroundColor={t.bg}
    >
      <XStack aria-hidden>
        <Glyph size={14} color={t.icon} />
      </XStack>
      <Text {...TYPE_ROLE_STYLES.chip} fontWeight="600" color={t.fg} numberOfLines={1}>
        {label}
      </Text>
    </XStack>
  );
};
