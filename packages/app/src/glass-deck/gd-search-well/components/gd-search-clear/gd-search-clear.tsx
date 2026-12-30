'use client';

import { View } from 'tamagui';
import { GD_SEARCH, GdIcon } from '@gymos/ui';
import { GdPressable } from '../../../gd-pressable/gd-pressable';
import { gdWebStyle } from '../../../gd-web-style';

const { clear } = GD_SEARCH;

/**
 * Web: the search well's clear button (9.17): a 44 px target holding a 24 px disc. Without a value it is
 * invisible, shrunk to .6, out of the tab order and deaf to the pointer. Native: `.native.tsx`.
 */
export const GdSearchClear = ({
  shown,
  onPress,
  ink,
  fill,
  edge,
  reduced,
}: {
  shown: boolean;
  onPress: () => void;
  ink: string;
  fill: string;
  edge: string;
  reduced: boolean;
}) => (
  <View
    className={`gd-search-clear${reduced ? ' gd-rm' : ''}`}
    style={gdWebStyle({
      position: 'absolute',
      top: 0,
      end: 0,
      width: clear.target,
      height: clear.target,
      opacity: shown ? 1 : 0,
      scale: reduced || shown ? 1 : clear.hiddenScale,
      pointerEvents: shown ? 'auto' : 'none',
    })}
  >
    <GdPressable
      role="button"
      aria-label={GD_SEARCH.clearLabel}
      tabIndex={shown ? 0 : -1}
      onPress={onPress}
      style={{ width: clear.target, height: clear.target }}
      contentStyle={{ alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={gdWebStyle({
          width: clear.disc,
          height: clear.disc,
          borderRadius: clear.disc / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: fill,
          boxShadow: `inset 0 0 0 1px ${edge}`,
        })}
      >
        <GdIcon name="x" use="clearSearch" color={ink} />
      </View>
    </GdPressable>
  </View>
);
