'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const PlanDeckSnackEmpty = ({
  about,
  onAdd,
}: {
  about: string | null;
  onAdd: (() => void) | null;
}) => (
  <View className="fail5 calm arrive">
    <GdIcon name="alert" use="kind" color="currentColor" />
    <View>
      <Text render="b">This snack is empty</Text>
      {onAdd === null ? null : (
        <>
          <Text render="p">
            {`The planner found no foods that fit ${about === null ? 'the target' : `about ${about} kcal`}. Add them yourself.`}
          </Text>
          <View className="acts">
            <button type="button" className="lnk" aria-haspopup="dialog" onClick={onAdd}>
              <GdIcon name="plus" use="wellHeading" color="currentColor" />
              Add a food
            </button>
          </View>
        </>
      )}
    </View>
  </View>
);
