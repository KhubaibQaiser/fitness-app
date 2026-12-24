'use client';

import { Input, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { gdText } from '../../../glass-deck/gd-text';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import type { useCommandPalette } from '../use-command-palette';
import { PALETTE_LOOK } from './palette-look';
import { usePaletteLook } from './use-palette-look';

const { height, padX, gap } = PALETTE_LOOK.field;
const text = gdText('fieldValue', 'desktop');

export const PaletteField = ({
  name,
  p,
}: {
  name: string;
  p: ReturnType<typeof useCommandPalette>;
}) => {
  const { c } = usePaletteLook();
  return (
    <View
      flexDirection="row"
      alignItems="center"
      style={{ height, gap, paddingStart: padX, paddingEnd: padX }}
    >
      <GdIcon name="search" color={c.ink2} />
      <Input
        ref={p.field}
        flex={1}
        style={gdWebStyle({
          ...text,
          lineHeight: `${text.lineHeight}px`,
          color: c.ink,
          height,
          minWidth: 0,
          padding: 0,
          borderWidth: 0,
          backgroundColor: 'transparent',
          caretColor: c.ink,
          outlineStyle: 'none',
        })}
        placeholderTextColor={c.placeholder}
        autoFocus
        autoComplete="off"
        value={p.query}
        onChangeText={p.setQuery}
        placeholder={name}
        aria-label={name}
        role="combobox"
        aria-expanded
        aria-autocomplete="list"
        aria-controls={p.listId}
        aria-activedescendant={p.activeId}
        onKeyDown={(e) => {
          if (!e.nativeEvent.isComposing) p.onKey(e.key, () => e.preventDefault());
        }}
      />
    </View>
  );
};
