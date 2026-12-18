'use client';

import { View } from 'tamagui';

/**
 * Progress loading (design 6, row 20): the section's own blocks breathing, text-inset, then a block on the wells'
 * edge; the plot's height is set by CSS (176, 264 from 1024), so the static shell draws it right. No spinner.
 */
export const ClientPageProgressSkeleton = () => (
  <>
    <View className="sk in" aria-hidden>
      <i style={{ width: '44%', height: 48, marginTop: 8 }} />
      <i style={{ width: '36%', height: 20, marginTop: 20 }} />
      <i className="qskp" style={{ marginTop: 8 }} />
      <i style={{ width: '70%', height: 16, marginTop: 44 }} />
    </View>
    <View className="sk" aria-hidden>
      <i style={{ height: 300, borderRadius: 16, marginTop: 32 }} />
    </View>
  </>
);
