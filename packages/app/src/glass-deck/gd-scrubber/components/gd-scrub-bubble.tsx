import { Text } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SCRUB, useGdColors } from '@gymos/ui';
import { gdText } from '../../gd-text';

const { bubble } = GD_SCRUB;

/** The scrubber's bubble (9.19): near glass naming where the thumb is. Placed and animated by the scrubber. */
export const GdScrubBubble = ({ word }: { word: string }) => {
  const c = useGdColors();
  return (
    <GlassDeckSurface
      depth="near"
      radius={bubble.radius}
      style={{ height: bubble.height, paddingHorizontal: bubble.padX, justifyContent: 'center' }}
    >
      <Text numberOfLines={1} style={[gdText('scrubberBubble', 'phone'), { color: c.ink }]}>
        {word}
      </Text>
    </GlassDeckSurface>
  );
};
