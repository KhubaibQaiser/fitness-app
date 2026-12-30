'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { useCheckInMessage } from '../use-check-in-message';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInGlyph } from './check-in-glyph';

/**
 * A message for the client (design 5.17): the engine's client summary as sent, with Copy and Open WhatsApp for
 * the coach to send it himself.
 */
export const CheckInMessage = ({ m, text }: { m: CheckInModel; text: string }) => {
  const headingId = useId();
  const msg = useCheckInMessage(text, m.phone, m.announce);
  return (
    <View render="section" aria-labelledby={headingId} className="gd-well msgw">
      <Text render="h3" id={headingId} className="wh">
        <CheckInGlyph name="chat" size={14} />A message for {m.first}
      </Text>
      <Text className="mt">{text}</Text>
      <View className="s-row">
        <View className="qb">
          <GdButton kind="cancel" todayRow={!m.desktop} label={msg.copyLabel} onPress={msg.copy} />
        </View>
        <View className="qb">
          <GdButton
            kind="cancel"
            todayRow={!m.desktop}
            label="Open WhatsApp"
            arrow
            onPress={msg.whatsApp}
          />
        </View>
      </View>
    </View>
  );
};
