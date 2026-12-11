'use client';

import { GdSearchPlate } from '../../glass-deck/gd-search-plate';
import { CLIENTS_CHIPS, CLIENTS_WORDS } from './clients-copy';
import type { ClientsScreenModel } from './use-clients-screen';

/** The roster's search plate (design.md 5.2): the search over the chips with their counts. */
export const ClientsPlate = ({ m }: { m: ClientsScreenModel }) => (
  <GdSearchPlate
    look={m.look}
    value={m.typed}
    onChangeText={m.onType}
    onSubmit={m.onSubmit}
    listId="clients-list"
    inputRef={m.refs.search}
    chips={CLIENTS_CHIPS.map((chip) => ({
      id: chip.key,
      label: chip.label,
      count: m.chips.counts[chip.count],
    }))}
    chip={m.show}
    onChip={m.onChip}
    chipsLabel={CLIENTS_WORDS.chips}
    pinned={m.pinned}
    busy={m.chips.hidden}
    testID="clients-block-plate"
  />
);
