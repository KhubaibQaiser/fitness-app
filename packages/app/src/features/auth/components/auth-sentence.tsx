'use client';

import { Text, View, type TextStyle } from 'react-native';
import { AUTH } from '../auth-spec';
import { useAuthLook } from '../use-auth-look';
import { useAuthSentence } from '../use-auth-sentence';

export const AUTH_HEADING_ID = 'auth-say';

/** The desktop sentence wraps balanced (5.1); React Native has no such style, so it is web only. */
const BALANCE: TextStyle & { textWrap: 'balance' } = { textWrap: 'balance' };

/** The sentence on the sky, which is the screen's heading and names the panel (auth design.md 5.1). */
export const AuthSentence = ({ text }: { text: string }) => {
  const { c, type, breakpoint } = useAuthLook();
  const s = useAuthSentence(text);
  const spec =
    breakpoint === 'phone' ? null : breakpoint === 'compact' ? AUTH.compact : AUTH.desktop;
  const style = [type.sentence, { color: c.inkSky }, spec === null ? null : BALANCE];
  return (
    <View
      style={{
        marginTop: spec?.sentenceTop ?? AUTH.phone.sentenceTop,
        minHeight: spec?.sentenceMin ?? type.sentence.lineHeight,
      }}
    >
      <Text ref={s.next} role="heading" aria-level={1} id={AUTH_HEADING_ID} style={style}>
        {text}
      </Text>
      {s.leaving === null ? null : (
        <Text
          ref={s.old}
          aria-hidden
          style={[...style, { position: 'absolute', top: 0, start: 0, end: 0 }]}
        >
          {s.leaving}
        </Text>
      )}
    </View>
  );
};
