'use client';

import { YStack } from 'tamagui';

type PaceTrackProps = {
  t: number;
  floorT: number | null;
  stops: readonly number[];
};

/**
 * The drawn track: the rail, the Sunflower fill up to the thumb, the stop ticks, the floor tick in
 * `status.danger.text`, and the Sunflower thumb with an ink ring. Logical `start` mirrors it in RTL.
 */
export const PaceTrack = ({ t, floorT, stops }: PaceTrackProps) => (
  <YStack height={44} justifyContent="center" pointerEvents="none">
    <YStack height={8} borderRadius={999} backgroundColor="$borderSubtle" overflow="hidden">
      <YStack
        position="absolute"
        start={0}
        top={0}
        bottom={0}
        width={`${t * 100}%`}
        backgroundColor="$actionBg"
      />
    </YStack>
    {stops.map((stop) => (
      <YStack
        key={stop}
        position="absolute"
        start={`${stop * 100}%`}
        top={15}
        width={2}
        height={14}
        marginStart={-1}
        backgroundColor="$borderControl"
      />
    ))}
    {floorT === null ? null : (
      <YStack
        position="absolute"
        start={`${floorT * 100}%`}
        top={10}
        width={2}
        height={24}
        marginStart={-1}
        backgroundColor="$statusDangerText"
      />
    )}
    <YStack
      position="absolute"
      start={`${t * 100}%`}
      top={8}
      width={28}
      height={28}
      marginStart={-14}
      borderRadius={999}
      backgroundColor="$actionBg"
      borderWidth={2}
      borderColor="$actionFg"
    />
  </YStack>
);
