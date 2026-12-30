'use client';

import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_GLASS_STYLE_HREF, GdIcon, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdEmptyNote } from '../../glass-deck/gd-empty-note/gd-empty-note';
import { GdSegmented } from '../../glass-deck/gd-segmented/gd-segmented';
import { BirthDateConfirm } from '../client-birth-date/birth-date-confirm';
import { CLIENT_PAGE_SECTIONS, type ClientPageSection } from './client-page-section';
import { CLIENT_PAGE_STYLE_HREF, clientPageWebCss } from './client-page-web-css';
import { ClientPageDetails } from './components/client-page-details';
import { ClientPageFigure } from './components/client-page-figure';
import { ClientPageMenu } from './components/client-page-menu/client-page-menu';
import { ClientPageNotes } from './components/client-page-notes/client-page-notes';
import { ClientPageNoteSheet } from './components/client-page-notes/components/client-page-note-sheet';
import { ClientPagePlanMain } from './components/client-page-plan-main';
import { ClientPagePlanSide } from './components/client-page-plan-side/client-page-plan-side';
import { ClientPageProgress } from './components/client-page-progress-section/components/client-page-progress-root';
import { ClientPageSkeleton } from './components/client-page-skeleton';
import { ClientPageSteps } from './components/client-page-steps';
import { ClientPageStrip } from './components/client-page-strip';
import { useClientPage } from './use-client-page';

/** The arrival's rises (7.1): the sections row at 40 ms, the wells from 200 ms, 60 ms apart. */
const SECTIONS_RISE_MS = 40;
const WELL_RISE_MS = 200;

/**
 * Glass Deck client page (docs/revamp/design/client-page/design.md), web: the veiled sky and one pane of mid
 * glass where the open-client move lands; inside it the pinned strip, the name, the safety line, the sections
 * row and the section (Overview, Progress, Plan); the menu and the Add note sheet. The navigation is the
 * shell's.
 */
export const ClientPageScreen = ({
  clientId,
  section,
  gone,
  onGone,
  covered = false,
}: {
  clientId: string;
  section: ClientPageSection;
  /** The address left this page; the deck holds it for its move back to the row (phone). */
  gone: boolean;
  onGone: () => void;
  covered?: boolean;
}) => {
  const m = useClientPage(clientId, section, gone, onGone, covered);
  const v = m.view;
  const d = m.data;
  const overview = m.shown === 'overview';
  const s = m.sections;
  return (
    <View
      ref={m.refs.root as never}
      className={`gd-cp${m.reduced ? ' rm' : ''}${m.switched ? ' sw' : ''}${m.closing ? ' cl' : ''}${covered ? ' cov' : ''}${m.figStuck ? ' qstuck' : ''}`}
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
            {m.loading ? <ClientPageSkeleton section={m.section} /> : null}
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
                    <Text>{v.safety}</Text>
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
                <View className="pg">
                  {s?.steps === true ? (
                    <section className="r-step" aria-label="Next step">
                      <ClientPageSteps
                        steps={v.steps}
                        calmNext={v.calmNext}
                        offTrack={v.offTrack}
                        deal
                        desktop={m.desktop}
                        birthDate={m.birthDate}
                        onGo={m.go}
                      />
                    </section>
                  ) : null}
                  {!s?.figure ? null : (
                    <ClientPageFigure
                      v={v}
                      series={s.series}
                      units={m.units}
                      desktop={m.desktop}
                      rise={m.entrance}
                      reduced={m.reduced}
                      onSay={m.onSay}
                      logWeighInHref={m.logWeighInHref}
                    />
                  )}
                  {/* Layout v3 (O411, O414): one column; Overview ends with the notes, Plan's wells sit under the plan. */}
                  {s === null ? null : overview ? (
                    <View className="r-main">
                      <ClientPageDetails
                        groups={m.facts}
                        birthDate={m.birthDate}
                        delay={m.entrance ? WELL_RISE_MS : null}
                      />
                      <ClientPageNotes notes={m.notes} today={s.series.today} onAdd={m.note.show} />
                    </View>
                  ) : m.shown === 'progress' ? (
                    m.progress.data === undefined ? null : (
                      <View className="r-main">
                        <ClientPageProgress
                          query={{ ...m.progress, data: m.progress.data }}
                          clientId={m.clientId}
                          units={m.units}
                          reduced={m.reduced}
                          desktop={m.desktop}
                          scroller={m.refs.scroller}
                          say={m.onSay}
                          onGo={m.go}
                        />
                      </View>
                    )
                  ) : (
                    <View className="r-main">
                      <ClientPagePlanMain block={s.plan} desktop={m.desktop} onGo={m.go} />
                      <View className="pl2">
                        <ClientPagePlanSide
                          goal={s.planGoal}
                          diet={s.planDiet}
                          goalHref={s.goalHref}
                          dietHref={s.dietHref}
                          onGo={m.go}
                        />
                      </View>
                    </View>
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
        handing={m.menuHanding}
        covered={m.note.open}
        menuRef={m.refs.menuEl}
        desktop={m.desktop && m.hydrated}
        onItem={m.onItem}
        onClose={m.onCloseMenu}
      />
      {d === undefined ? null : (
        <View className="nsh">
          <ClientPageNoteSheet s={m.note} name={d.client.name} />
        </View>
      )}
      <BirthDateConfirm m={m.birthDate} />
      <Text aria-live="polite" className="sr">
        {m.say}
      </Text>
    </View>
  );
};
