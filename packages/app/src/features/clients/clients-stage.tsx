'use client';

import { ScrollView, View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { ClientsCard } from './clients-card';
import type { ClientsScreenModel } from './use-clients-screen';
import { useClientsStage } from './use-clients-stage';

const web = (css: Record<string, string | number>): ViewStyle => css;
const NO_BAR = web({ scrollbarWidth: 'none' });
/** The card's own padding (5.5). */
const PAD = 24;

/**
 * The stage, phone only (design.md 3.2, 5.5): the card of the open-client move over the screen, one object that
 * grows from the tapped row into the page's box and back (shared 9.20). Desktop has no card since the owner's
 * ruling of 2026-12-10: the page opens beside the list directly.
 */
export const ClientsStage = ({ m }: { m: ClientsScreenModel }) => {
  const s = useClientsStage(m);
  const box = s.cardBox;
  return (
    <View
      aria-live="off"
      pointerEvents="box-none"
      style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 8 }}
    >
      {s.carded && s.shown !== null ? (
        <View
          ref={s.refs.wrap}
          style={[
            { position: 'absolute' },
            box === null
              ? null
              : { top: box.top, start: box.start, width: box.width, height: box.height },
          ]}
        >
          <GlassDeckSurface depth="mid" radius={28} style={{ flex: 1, overflow: 'hidden' }}>
            <ScrollView showsVerticalScrollIndicator={false} style={[{ flex: 1 }, NO_BAR]}>
              <View ref={s.refs.content}>
                <ClientsCard
                  key={s.shown.id}
                  row={s.shown}
                  today={m.today}
                  bp={m.layout.bp}
                  pad={PAD}
                  instant={s.instant}
                />
              </View>
            </ScrollView>
          </GlassDeckSurface>
        </View>
      ) : null}
    </View>
  );
};
