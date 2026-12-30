'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

/**
 * The error line under a row (Account 5.13, 5.16): the 16 px `alert` and the sentence in `flag`, an alert for
 * assistive technology. It opens its own room on the layout spring (7.3) and takes none when empty.
 */
export const AccountErrorLine = ({ text }: { text: string | undefined }) => (
  <View className={text ? 'msg on' : 'msg'}>
    <View>
      <Text render="div" role="alert" className="err">
        {text ? (
          <>
            <span className="ic">
              <GdIcon name="alert" use="kind" color="currentColor" />
            </span>
            <span>{text}</span>
          </>
        ) : null}
      </Text>
    </View>
  </View>
);
