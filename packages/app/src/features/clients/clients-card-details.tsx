'use client';

import { Text, View } from 'react-native';
import { GlassDeckRecipe, type GlassDeckColors } from '@gymos/ui';
import { gdText } from '../../glass-deck/gd-text';
import type { ClientsCardDetail } from './clients-card-copy';
import { clientsText } from './clients-type';

/** The details well (design.md 5.7): one recessed well of label and value rows, a rule above every row but the first. */
export const ClientsCardDetails = ({
  details,
  c,
}: {
  details: readonly ClientsCardDetail[];
  c: GlassDeckColors;
}) => {
  return (
    <GlassDeckRecipe
      recipe="well"
      style={{ marginTop: 20, paddingVertical: 4, paddingHorizontal: 16 }}
    >
      <View role="region" aria-label="Details">
        {details.map((d, i) => (
          <View
            key={d.label}
            style={{
              minHeight: 36,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: c.rule,
            }}
          >
            <Text style={[clientsText(14, 400), { color: c.ink2, flexShrink: 0 }]}>{d.label}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text numberOfLines={1} style={[clientsText(14, 500), { color: c.ink }]}>
                {d.value}
              </Text>
              {d.chip === undefined ? null : (
                <GlassDeckRecipe recipe="chip" style={{ gap: 6, alignItems: 'center' }}>
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      ...(d.chip.dot === 'filled'
                        ? { backgroundColor: c.ink }
                        : { borderWidth: 1.5, borderColor: c.ink }),
                    }}
                  />
                  <Text style={[gdText('smallLabel', 'phone'), { color: c.ink }]}>
                    {d.chip.label}
                  </Text>
                </GlassDeckRecipe>
              )}
            </View>
          </View>
        ))}
      </View>
    </GlassDeckRecipe>
  );
};
