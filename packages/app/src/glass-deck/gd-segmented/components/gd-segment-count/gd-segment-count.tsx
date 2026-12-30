import { Text, type TextStyle } from 'react-native';
import { GdRoll } from '@gymos/ui';

/**
 * Web: a chip's count (shared design.md 9.1, 10.4). `rolls`: the figure rolls when it changes (the chips); the
 * tabs' counts cut. Native: `.native.tsx`.
 */
export const GdSegmentCount = ({
  count,
  rolls,
  style,
}: {
  count: string;
  rolls: boolean;
  style: TextStyle;
}) => <Text style={style}>{rolls ? <GdRoll value={count} /> : count}</Text>;
