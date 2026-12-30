'use client';

import { View } from 'tamagui';

/** The key's four items, as wide as "150 g protein", "210 g carbs", "70 g fat" and "30 g fibre", so they wrap as the loaded key does. */
const KEY = [99, 80, 62, 70] as const;

/**
 * Plan's loading (design 6.1): the head, the kcal, the bar, its key and the action, in the loaded block's own
 * wrappers so each sits where the loaded one does. The wells under the plan are not drawn; they fill when the data
 * arrives (O418).
 */
export const ClientPagePlanSkeleton = () => (
  <>
    <View className="in pl-h">
      <i className="skv" />
      <i className="skch" />
    </View>
    <View className="in pl-k metric skm">
      <i className="skn" />
    </View>
    <i className="in skbar" />
    <View className="in skkey">
      {KEY.map((w) => (
        <i key={w} style={{ width: w }} />
      ))}
    </View>
    <View className="in pl-a">
      <View className="pl-b">
        <i />
      </View>
    </View>
  </>
);
