import { useId, type ReactNode } from 'react';
import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import type { GuideInfo, GuideSection } from '../../../guide-types';
import type { GuidePage } from '../../../use-guide-page';
import { GuideContents } from './guide-contents';

export const GuidePane = ({
  page,
  sections,
  name,
  other,
  hero,
  under,
  chooser,
  figures,
}: {
  page: GuidePage;
  sections: readonly GuideSection[];
  name: string;
  other: GuideInfo['other'];
  hero: ReactNode;
  under?: ReactNode;
  chooser?: ReactNode;
  figures?: Readonly<Record<string, string>>;
}) => {
  const foldId = useId();
  const cls = ['res', page.stuck ? 'stuck' : null, page.open ? 'open' : null];
  return (
    <View
      ref={page.refs.pane}
      render="aside"
      aria-label={name}
      className={cls.filter(Boolean).join(' ')}
    >
      <GlassDeckSurface depth="mid" radius={28} className="res-in">
        <View className="rbk" aria-hidden />
        <View className="top">
          <View className="hero">{hero}</View>
          {page.desktop ? null : (
            <button
              ref={page.refs.more}
              type="button"
              className="more"
              aria-label="Contents"
              aria-expanded={page.open}
              aria-controls={foldId}
              onClick={page.toggle}
            >
              <span className="turn">
                <GdIcon name="down" color="currentColor" />
              </span>
            </button>
          )}
        </View>
        {under}
        <View id={foldId} className="fold">
          <View>
            {chooser}
            <GuideContents
              sections={sections}
              current={page.current}
              figures={figures}
              onGo={page.jump}
            />
            <button type="button" className="lr pair" onClick={() => page.go(other.href)}>
              <span>
                <b>{other.title}</b>
                <small>{other.line}</small>
              </span>
              <GdIcon name="rightArrow" color="currentColor" />
            </button>
          </View>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
