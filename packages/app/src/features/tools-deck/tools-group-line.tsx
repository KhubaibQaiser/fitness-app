'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

/**
 * One error line under a group of narrow wells (shared 9.37): it names the bad fields, opens on the layout
 * spring, and takes no room when none is bad. Every field in the group is described by it.
 */
export const ToolsGroupLine = ({ id, text }: { id: string; text: string | undefined }) => (
  <View className={text === undefined ? 'msg' : 'msg on'}>
    <View>
      <Text render="div" id={id} role="alert" className="msg-in">
        {text === undefined ? null : (
          <>
            <span className="ic">
              <GdIcon name="alert" use="kind" color="currentColor" />
            </span>
            <span>{text}</span>
          </>
        )}
      </Text>
    </View>
  </View>
);
