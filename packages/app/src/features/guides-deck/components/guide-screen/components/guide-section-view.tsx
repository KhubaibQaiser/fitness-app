import { Text, View } from 'tamagui';
import type { GuideSection } from '../../../guide-types';
import { guideHeadingId } from '../../../use-guide-page';
import { GuideBlockView } from './guide-block-view';

export const GuideSectionView = ({ section }: { section: GuideSection }) => {
  const headingId = guideHeadingId(section.id);
  return (
    <View render="section" id={section.id} aria-labelledby={headingId} className="sec">
      <Text render="h2" id={headingId} tabIndex={-1} className="h2">
        {section.step === undefined ? null : (
          <>
            <i className="n" aria-hidden="true">
              {section.step}
            </i>
            <span className="sr">Step {section.step}: </span>
          </>
        )}
        {section.title}
      </Text>
      {section.blocks.map((block, i) => (
        <GuideBlockView key={i} block={block} />
      ))}
    </View>
  );
};
