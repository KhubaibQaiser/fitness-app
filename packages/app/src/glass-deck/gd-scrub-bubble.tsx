import { Text } from 'react-native';
import { GlassDeckSurface } from '@gymos/platform';
import { GD_SCRUB, GLASS_DECK_COLORS, useGlassDeckMode } from '@gymos/ui';
import { gdText } from './gd-text';

const { bubble } = GD_SCRUB;

/** The scrubber's bubble (9.19): near glass naming where the thumb is. Placed and animated by the scrubber. */
export const GdScrubBubble = ({ word }: { word: string }) => (
  <GlassDeckSurface
    depth="near"
    radius={bubble.radius}
    style={{ height: bubble.height, paddingHorizontal: bubble.padX, justifyContent: 'center' }}
  >
    <Text
      numberOfLines={1}
      style={[
        gdText('scrubberBubble', 'phone'),
        { color: GLASS_DECK_COLORS[useGlassDeckMode()].ink },
      ]}
    >
      {word}
    </Text>
  </GlassDeckSurface>
);
