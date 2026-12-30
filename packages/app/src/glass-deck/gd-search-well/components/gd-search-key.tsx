'use client';

import { Text } from 'react-native';
import { View } from 'tamagui';
import { GD_SEARCH } from '@gymos/ui';
import { gdText } from '../../gd-text';
import { gdWebStyle } from '../../gd-web-style';

const { keyCap } = GD_SEARCH;

/**
 * Web, from 1024 up: the "/" key cap at the search well's right end (9.17), 24 px square on `field` with an
 * `edge` ring. Hidden from assistive technology (the input names its shortcut) and from the pointer; it fades
 * out over 140 ms while the field has focus or a value.
 */
export const GdSearchKey = ({
  shown,
  ink,
  fill,
  edge,
  reduced,
}: {
  shown: boolean;
  ink: string;
  fill: string;
  edge: string;
  reduced: boolean;
}) => (
  <View
    aria-hidden
    className={`gd-search-key${reduced ? ' gd-rm' : ''}`}
    style={gdWebStyle({
      position: 'absolute',
      top: keyCap.top,
      end: keyCap.end,
      width: keyCap.size,
      height: keyCap.size,
      borderRadius: keyCap.radius,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: fill,
      boxShadow: `inset 0 0 0 1px ${edge}`,
      pointerEvents: 'none',
      opacity: shown ? 1 : 0,
    })}
  >
    <Text style={[gdText('searchKeyCap', 'desktop'), { color: ink }]}>/</Text>
  </View>
);
