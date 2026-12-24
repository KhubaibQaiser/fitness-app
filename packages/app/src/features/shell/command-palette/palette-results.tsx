'use client';

import { View } from 'tamagui';
import { GdThumb } from '../../../glass-deck/gd-thumb';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import { PaletteOption } from '../palette-option';
import type { useCommandPalette } from '../use-command-palette';
import { PaletteHeading } from './palette-heading';
import { PALETTE_LOOK } from './palette-look';
import { PaletteMessage } from './palette-message';
import { PaletteWaiting } from './palette-waiting';
import { PALETTE_STYLE_HREF, paletteWebCss } from './palette-web-css';
import { usePaletteLens } from './use-palette-lens';
import { usePaletteLook } from './use-palette-look';

const { well, row } = PALETTE_LOOK;
const LISTBOX: object = { role: 'listbox' };

export const PaletteResults = ({ p }: { p: ReturnType<typeof useCommandPalette> }) => {
  const { c, wellShadow } = usePaletteLook();
  const lens = usePaletteLens(p.activeId, [p.status, ...p.options.map((o) => o.id)].join(' '));
  const rows = (kind: 'client' | 'action') =>
    p.options
      .filter((o) => o.kind === kind)
      .map((o) => (
        <PaletteOption
          key={o.id}
          domId={`${p.listId}-${o.id}`}
          option={o}
          selected={o.id === p.activeOptionId}
          onChoose={p.choose}
          onPoint={p.point}
        />
      ));
  const clients = rows('client');
  return (
    <View
      id={p.listId}
      {...LISTBOX}
      aria-label="Results"
      className="gd-palette-well"
      style={gdWebStyle({
        position: 'relative',
        maxHeight: well.maxHeight,
        padding: well.padding,
        borderRadius: well.radius,
        backgroundColor: c.well,
        boxShadow: wellShadow,
      })}
    >
      <style href={PALETTE_STYLE_HREF} precedence="default">
        {paletteWebCss()}
      </style>
      {lens.place.opacity === 1 ? (
        <GdThumb place={lens.place} jump={lens.jump} radius={row.radius} fill={c.lensFill} />
      ) : null}
      {p.status === 'loading' ? <PaletteWaiting /> : null}
      {p.status === 'error' ? (
        <PaletteMessage words="Couldn’t search clients." onRetry={p.retry} />
      ) : null}
      {p.status === 'empty' ? (
        <PaletteMessage words={`No clients match “${p.query.trim()}”`} />
      ) : null}
      {clients.length > 0 ? (
        <PaletteHeading label={p.status === 'recent' ? 'Recent clients' : 'Clients'} />
      ) : null}
      {clients}
      <PaletteHeading label="Actions" />
      {rows('action')}
    </View>
  );
};
