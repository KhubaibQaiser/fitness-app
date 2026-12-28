import { Text } from 'tamagui';
import type { GuideBlock } from '../../../guide-types';
import { GuideFormula } from '../../guide-formula';
import { GuideExample } from './guide-example';
import { GuideRows } from './guide-rows';
import { GuideTags } from './guide-tags';

const TONE = { quiet: 'p q', small: 'p s' } as const;

export const GuideBlockView = ({ block }: { block: GuideBlock }) => {
  switch (block.kind) {
    case 'text':
      return <p className={block.tone === undefined ? 'p' : TONE[block.tone]}>{block.text}</p>;
    case 'heading':
      return (
        <Text render="h3" className="h3">
          {block.text}
        </Text>
      );
    case 'formula':
      return <GuideFormula lines={block.lines} />;
    case 'rows':
      return <GuideRows rows={block.rows} />;
    case 'example':
      return <GuideExample title={block.title} line={block.line} />;
    case 'tags':
      return <GuideTags tags={block.tags} />;
    case 'slot':
      return block.node;
  }
};
