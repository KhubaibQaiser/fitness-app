'use client';

import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import { useCommandPalette } from '../use-command-palette';
import { PaletteField } from './palette-field';
import { PaletteLive } from './palette-live';
import { PALETTE_LOOK, paletteFade, paletteMove } from './palette-look';
import { PaletteResults } from './palette-results';
import { usePaletteLook } from './use-palette-look';

const NAME = 'Search clients and actions';
const { zIndex, top, width, maxWidth, radius, padding } = PALETTE_LOOK;

export const PaletteWindow = ({
  open,
  shown,
  reduced,
  onClose,
}: {
  open: boolean;
  shown: boolean;
  reduced: boolean;
  onClose: () => void;
}) => {
  const p = useCommandPalette(open, onClose);
  const { c } = usePaletteLook();
  const pointerEvents = open ? 'auto' : 'none';
  const place: object = {
    position: 'fixed',
    zIndex,
    top,
    start: 0,
    end: 0,
    marginInline: 'auto',
    width,
    maxWidth,
    padding,
    pointerEvents,
    ...paletteMove(shown, reduced),
  };
  return (
    <>
      <View
        aria-hidden
        onPress={onClose}
        style={gdWebStyle({
          position: 'fixed',
          inset: 0,
          zIndex,
          backgroundColor: c.scrim,
          pointerEvents,
          opacity: shown ? 1 : 0,
          transition: paletteFade(reduced),
        })}
      />
      <GlassDeckSurface depth="near" radius={radius} style={place}>
        <View id={p.dialogId} role="dialog" aria-modal aria-label={NAME} {...{ inert: !open }}>
          <PaletteField name={NAME} p={p} />
          <PaletteResults p={p} />
          <PaletteLive words={p.noMatch} />
        </View>
      </GlassDeckSurface>
    </>
  );
};
