import Animated from 'react-native-reanimated';
import { gdText } from '../../../gd-text';
import { useGdFormColors } from '../../../use-gd-form-colors';
import { useGdDigitArrive } from './use-gd-digit-arrive.native';

/** Native: one digit of a code cell; it scales from .5 and fades in on the control spring (9.13). Web: `gd-code-digit.tsx`. */
export const GdCodeDigit = ({
  digit,
  arrive,
  delayMs,
}: {
  digit: string;
  arrive: boolean;
  delayMs: number;
}) => (
  <Animated.Text
    style={[
      gdText('codeDigit', 'phone'),
      { color: useGdFormColors().c.ink },
      useGdDigitArrive(arrive, delayMs),
    ]}
  >
    {digit}
  </Animated.Text>
);
