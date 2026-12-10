'use client';

import { ScrollView, View, type ViewStyle } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_MS, GD_OPEN_MOVE } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { ClientsCard } from './clients-card';
import { ClientsCardSkeleton } from './clients-card-skeleton';
import { CLIENTS_WORDS } from './clients-copy';
import { CLIENTS_STAGE } from './clients-motion';
import { ClientsStageLight } from './clients-stage-light';
import type { ClientsScreenModel } from './use-clients-screen';
import { useClientsStage } from './use-clients-stage';

const web = (css: Record<string, string | number>): ViewStyle => css;
const NO_BAR = web({ scrollbarWidth: 'none' });
/** Phone: the card's own padding (5.5). */
const PHONE_PAD = 24;

/**
 * The stage (design.md 3.2, 5.5 to 5.9): on desktop the selected client's card beside the roster, its light
 * behind it and "Open client" under it; on the phone only the card of the open-client move, over the screen.
 * The card is one object: at rest on the stage, and grown into the page's box by the move (shared 9.20).
 */
export const ClientsStage = ({ m }: { m: ClientsScreenModel }) => {
  const s = useClientsStage(m);
  const { stage } = s;
  const pad = stage?.pad ?? PHONE_PAD;
  const box = s.cardBox;
  return (
    <View
      aria-live="off"
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: stage?.start ?? 0,
        end: stage?.end ?? 0,
        zIndex: 8,
      }}
    >
      {stage === null ? null : (
        <ClientsStageLight
          family={s.family}
          height={s.lightHeight}
          grows={s.lightGrows}
          mode={m.theme}
          reduced={m.reduced}
        />
      )}
      {s.carded && !m.paged ? (
        <View
          ref={s.refs.wrap}
          style={[
            { position: 'absolute' },
            box === null ? null : { top: box.top, start: box.start, width: box.width },
            box === null ? null : { height: box.height },
            { opacity: s.fadedOut ? 0 : 1 },
            web({
              transition: s.fadedOut
                ? `opacity ${GD_OPEN_MOVE.reducedOpenFadeMs}ms linear`
                : s.heightEase,
            }),
          ]}
        >
          <GlassDeckSurface depth="mid" radius={28} style={{ flex: 1, overflow: 'hidden' }}>
            {s.shown === null ? (
              s.loading ? (
                <ClientsCardSkeleton pad={pad} />
              ) : null
            ) : (
              <ScrollView
                ref={s.refs.scroller}
                showsVerticalScrollIndicator={false}
                style={[{ flex: 1 }, NO_BAR]}
              >
                <View
                  ref={s.refs.content}
                  onLayout={s.onContentLayout}
                  // Desktop: the content keeps the resting card's column while the card grows into the page (shared 9.20).
                  style={[
                    { opacity: s.faded ? 0 : 1, width: stage?.cardWidth },
                    web({ transition: s.contentFade }),
                  ]}
                >
                  <ClientsCard
                    key={s.shown.id}
                    row={s.shown}
                    today={m.today}
                    bp={m.layout.bp}
                    pad={pad}
                    instant={s.instant}
                  />
                </View>
              </ScrollView>
            )}
          </GlassDeckSurface>
        </View>
      ) : null}
      {stage === null || m.paged ? null : (
        <View
          pointerEvents={s.openShown ? 'auto' : 'none'}
          aria-hidden={!s.openShown}
          style={[
            {
              position: 'absolute',
              top: stage.top + s.cardHeight + 24,
              start: stage.cardStart,
              width: stage.cardWidth,
              opacity: s.openShown ? 1 : 0,
            },
            web({
              // `none` is not valid in a list: while the height does not ease, the opacity still fades.
              transition: [
                `opacity ${m.reduced ? GD_MS.reduced : CLIENTS_STAGE.open.fadeMs}ms ${m.reduced ? 'linear' : 'ease'} ${s.openDelay}ms`,
                s.heightEase === 'none' ? null : s.heightEase,
              ]
                .filter((t) => t !== null)
                .join(','),
            }),
          ]}
        >
          <GdButton
            kind="quiet"
            label={CLIENTS_WORDS.openClient}
            arrow
            onPress={s.onOpen}
            shortcuts="Enter"
            disabled={!s.openShown}
          />
        </View>
      )}
    </View>
  );
};
