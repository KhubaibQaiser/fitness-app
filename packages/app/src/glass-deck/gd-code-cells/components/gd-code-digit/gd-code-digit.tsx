'use client';

import { Text } from 'react-native';
import { gdText } from '../../../gd-text';
import { useGdFormColors } from '../../../use-gd-form-colors';
import { useGdDigitArrive } from './use-gd-digit-arrive';

const SECRET_DIGIT = { dataSet: { gdSecret: 'true' } };

/** Web: one digit of a code cell; it arrives by scaling from .5 and fading in (9.13). Keyed by its digit, so a new digit mounts and plays. */
export const GdCodeDigit = ({
  digit,
  arrive,
  delayMs,
}: {
  digit: string;
  arrive: boolean;
  delayMs: number;
}) => (
  <Text
    ref={useGdDigitArrive(arrive, delayMs)}
    // The panel's leaving copy empties every secret text (web: `data-gd-secret`); a code is a secret.
    {...SECRET_DIGIT}
    style={[gdText('codeDigit', 'phone'), { color: useGdFormColors().c.ink }]}
  >
    {digit}
  </Text>
);
