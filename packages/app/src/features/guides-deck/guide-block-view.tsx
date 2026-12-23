import { Text } from 'tamagui';
import { GuideExample } from './guide-example';
import { GuideFormula } from './guide-formula';
import { GuideRows } from './guide-rows';
import type { GuideBlock } from './guide-types';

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
      return <GuideExample line={block.line} />;
    case 'slot':
      return block.node;
  }
};
