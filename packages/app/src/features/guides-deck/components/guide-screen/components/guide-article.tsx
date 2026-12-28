import { View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import type { GuideSection } from '../../../guide-types';
import { GuideSectionView } from './guide-section-view';

export const GuideArticle = ({
  articleRef,
  titleId,
  lead,
  sections,
}: {
  articleRef: (node: unknown) => void;
  titleId: string;
  lead: string;
  sections: readonly GuideSection[];
}) => (
  <View ref={articleRef} render="article" aria-labelledby={titleId} className="art">
    <GlassDeckSurface depth="mid" radius={28} className="art-in">
      <View className="sec">
        <p className="p">{lead}</p>
      </View>
      {sections.map((section) => (
        <GuideSectionView key={section.id} section={section} />
      ))}
    </GlassDeckSurface>
  </View>
);
