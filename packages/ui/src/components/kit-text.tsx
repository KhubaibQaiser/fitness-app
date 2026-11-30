import type { ComponentProps } from 'react';
import { isWeb, Text } from 'tamagui';

const MONO = new Set(['mono', '$mono']);

const NativeText = (props: ComponentProps<typeof Text>) => (
  <Text
    {...(typeof props.fontFamily === 'string' && MONO.has(props.fontFamily)
      ? { fontVariant: ['tabular-nums'] }
      : {})}
    {...props}
  />
);

/**
 * The kit's text (F5, O113): on native it sets tabular figures on `mono` text, which F2 can't do from the font
 * config because Tamagui 3 gives a family no per-font style there. Web takes them from F2's font CSS.
 */
export const KitText = isWeb ? Text : (NativeText as typeof Text);
