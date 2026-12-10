import { Text, type TextStyle } from 'react-native';
import { GdRoll } from '@gymos/ui';

/** Native: a chip's count; the roll is two stacked texts, so it is not nested in a `Text`. Web: `gd-segment-count.tsx`. */
export const GdSegmentCount = ({
  count,
  rolls,
  style,
}: {
  count: string;
  rolls: boolean;
  style: TextStyle;
}) =>
  rolls ? (
    <GdRoll value={count} style={style} lineHeight={style.lineHeight ?? style.fontSize ?? 14} />
  ) : (
    <Text style={style}>{count}</Text>
  );
