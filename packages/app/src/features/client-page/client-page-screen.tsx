'use client';

import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_GLASS_STYLE_HREF, GdIcon, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import type { ClientHubTabId } from '../client-detail/client-hub-tabs';
import { ClientPageDetails } from './client-page-details';
import { ClientPageFigure } from './client-page-figure';
import { ClientPageMenu } from './client-page-menu';
import { ClientPageOldSection } from './client-page-old-section';
import { ClientPageSkeleton } from './client-page-skeleton';
import { ClientPageSteps } from './client-page-steps';
import { ClientPageStrip } from './client-page-strip';
import { CLIENT_PAGE_STYLE_HREF, clientPageWebCss } from './client-page-web-css';
import { CLIENT_PAGE_SECTIONS, useClientPage } from './use-client-page';

/** The arrival's rises (7.1): the sections row at 40 ms, the wells from 200 ms, 60 ms apart. */
const SECTIONS_RISE_MS = 40;
const WELL_RISE_MS = 200;

/**
 * Glass Deck client page (docs/revamp/design/client-page/design.md), web: the veiled sky and one pane of mid
 * glass where the open-client move lands; inside it the pinned strip, the name, the safety line, the sections
 * row and the section. Overview is built; Journey, Plan and History show the shipped sections for now.
 * The navigation is the shell's.
 */
export const ClientPageScreen = ({
  clientId,
  section,
  gone,
  onGone,
}: {
  clientId: string;
  section: ClientHubTabId;
  /** The address left this page; the deck holds it for its move back to the row (phone). */
  gone: boolean;
  onGone: () => void;
}) => {
  const m = useClientPage(clientId, section, gone, onGone);
  const v = m.view;
  const d = m.data;
  const overview = m.section === 'overview';
  return (
    <View
      ref={m.refs.root as never}
      className={`gd-cp${m.reduced ? ' rm' : ''}${m.switched ? ' sw' : ''}${m.closing ? ' cl' : ''}`}
      data-gd-mode={m.theme}
    >
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={CLIENT_PAGE_STYLE_HREF} precedence="default">
        {clientPageWebCss()}
      </style>
      <GlassDeckSky veil />
      <GlassDeckSurface depth="mid" radius={28} className="card2">
        <View ref={m.refs.scroller as never} className="c-in">
          <View
            ref={m.refs.content as never}
            className={`cw${m.stuck ? ' stuck' : ''}${m.leaving ? ' out' : ''}`}
            role="article"
            aria-label={d?.client.name ?? 'Client'}
          >
            <ClientPageStrip
              name={v === null ? null : (d?.client.name ?? null)}
              state={v?.state ?? null}
              menuOpen={m.menu !== null}
              backRef={m.refs.back}
              moreRef={m.refs.more}
              onBack={m.onBack}
              onMore={m.onMore}
            />
            {m.loading ? <ClientPageSkeleton /> : null}
            {v === null || d === undefined ? null : (
              <>
                <Text
                  render="h1"
                  ref={m.refs.name as never}
                  className="nm in"
                  {...({ title: d.client.name } as object)}
                >
                  {d.client.name}
                </Text>
                {v.safety === null ? null : (
                  <View className="care in">
                    <View>
                      <GdIcon name="alert" use="kind" color="currentColor" />
                    </View>
                    <span>{v.safety}</span>
                  </View>
                )}
                <View
                  className="secw rise"
                  style={{ '--dl': `${SECTIONS_RISE_MS}ms`, '--dy': '8px' } as never}
                >
                  <View
                    className="secs"
                    style={m.desktop ? { alignSelf: 'flex-start' } : undefined}
                  >
                    <GdSegmented
                      variant={m.desktop ? 'sectionWide' : 'section'}
                      label="Sections of this client"
                      equal={!m.desktop}
                      buttonPadX={m.desktop ? 18 : 6}
                      labelSize={m.desktop ? 14 : 13}
                      items={CLIENT_PAGE_SECTIONS}
                      value={m.section}
                      onChange={m.onSection}
                    />
                  </View>
                </View>
                <View className={overview ? 'pg' : 'pg wide'}>
                  {overview ? (
                    <>
                      <section className="r-step" aria-label="Next step">
                        <ClientPageSteps
                          steps={v.steps}
                          calmNext={v.calmNext}
                          deal
                          desktop={m.desktop}
                          onGo={m.go}
                        />
                      </section>
                      <ClientPageFigure v={v} desktop={m.desktop} rise={m.entrance} />
                      <aside className="r-side" aria-label="Details">
                        <ClientPageDetails
                          rows={v.details}
                          delay={m.entrance ? WELL_RISE_MS : null}
                        />
                      </aside>
                    </>
                  ) : (
                    <ClientPageOldSection m={m} />
                  )}
                </View>
              </>
            )}
          </View>
        </View>
        {m.failed ? (
          <View className="note">
            <GdEmptyNote
              icon="alert"
              title="Can't load this client"
              line="Check your connection, then try again."
              action={{ label: 'Try again', onPress: m.retry }}
            />
          </View>
        ) : null}
      </GlassDeckSurface>
      <ClientPageMenu
        items={m.items}
        at={m.menu}
        menuRef={m.refs.menuEl}
        desktop={m.desktop && m.hydrated}
        onItem={m.onItem}
        onClose={m.onCloseMenu}
      />
      <Text aria-live="polite" className="sr">
        {m.say}
      </Text>
    </View>
  );
};
