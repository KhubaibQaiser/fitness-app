'use client';

import { useId, type ReactNode } from 'react';
import { View } from 'tamagui';
import { GD_GLASS_STYLE_HREF, GlassDeckSky, glassDeckWebCss } from '@gymos/ui';
import { GdScreenScroll } from '../../../../glass-deck/gd-screen-scroll/gd-screen-scroll';
import type { GuideInfo, GuideSection } from '../../guide-types';
import type { GuidePage } from '../../use-guide-page';
import { GuideArticle } from './components/guide-article';
import { GuideHead } from './components/guide-head';
import { GuidePane } from './components/guide-pane';
import { GUIDE_STYLE_HREF, guideWebCss } from './guide-web-css';

export const GuideScreen = ({
  page,
  info,
  sections,
  hero,
  under,
  chooser,
  figures,
}: {
  page: GuidePage;
  info: GuideInfo;
  sections: readonly GuideSection[];
  hero: ReactNode;
  under?: ReactNode;
  chooser?: ReactNode;
  figures?: Readonly<Record<string, string>>;
}) => {
  const titleId = useId();
  const pane = (
    <GuidePane
      key="pane"
      page={page}
      sections={sections}
      name={info.pane}
      other={info.other}
      hero={hero}
      under={under}
      chooser={chooser}
      {...(figures === undefined ? {} : { figures })}
    />
  );
  const article = (
    <GuideArticle
      key="article"
      articleRef={page.refs.article}
      titleId={titleId}
      lead={info.lead}
      sections={sections}
    />
  );
  return (
    <View className={page.reduced ? 'gd-guide rm' : 'gd-guide'}>
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={GUIDE_STYLE_HREF} precedence="default">
        {guideWebCss()}
      </style>
      <GlassDeckSky veil />
      {page.mounted ? (
        <View className="app">
          <View render="section" aria-labelledby={titleId} className="col">
            <GdScreenScroll ref={page.refs.scroll} wide>
              <GuideHead
                title={info.title}
                titleId={titleId}
                who={info.who}
                desktop={page.desktop}
                onBack={page.back}
              />
              <View className="deck">{page.desktop ? [article, pane] : [pane, article]}</View>
            </GdScreenScroll>
          </View>
        </View>
      ) : null}
    </View>
  );
};
