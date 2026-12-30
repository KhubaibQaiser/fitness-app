'use client';

import { View as RnView, TextInput, type TextStyle, type ViewStyle } from 'react-native';
import { View } from 'tamagui';
import {
  GD_SEARCH,
  GD_SEARCH_STYLE_HREF,
  GdIcon,
  gdSearchWebCss,
  gdWellShadowWith,
} from '@gymos/ui';
import type { GdSearchWellProps } from '../gd-search-plate/gd-search-plate-types';
import { gdWebStyle } from '../gd-web-style';
import { GdSearchClear } from './components/gd-search-clear/gd-search-clear';
import { GdSearchKey } from './components/gd-search-key';
import { useGdSearchWell } from './use-gd-search-well';

const { well } = GD_SEARCH;

/** The 2 px focus ring, drawn inside at -2 px on any focus (9.17); React Native's types have no outline keys. */
const ringStyle = (color: string) =>
  ({
    outlineStyle: 'solid',
    outlineWidth: well.focusRing,
    outlineOffset: well.focusRingOffset,
    outlineColor: color,
  }) as unknown as ViewStyle;

/** Attributes React Native's `TextInput` type does not list; react-native-web passes them to the input. */
const SEARCH_ATTRS = {
  role: 'searchbox',
  'aria-label': GD_SEARCH.label,
  'aria-keyshortcuts': '/',
  inputMode: 'search',
  enterKeyHint: 'search',
  autoComplete: 'off',
  autoCapitalize: 'none',
  autoCorrect: false,
  spellCheck: false,
} as object;

/**
 * Web: the search well (shared design.md 9.17): the field well one line high with no label inside, a search
 * icon at the start, the clear button and, from 1024 up, the "/" key cap at the end. Native: `.native.tsx`.
 */
export const GdSearchWell = (props: GdSearchWellProps) => {
  const w = useGdSearchWell(props);
  const { c, fieldFill } = w;
  return (
    <RnView>
      <style href={GD_SEARCH_STYLE_HREF} precedence="default">
        {gdSearchWebCss()}
      </style>
      <View
        className={`gd-search-well${w.reduced ? ' gd-rm' : ''}`}
        style={gdWebStyle({
          position: 'relative',
          height: well.height,
          borderRadius: well.radius,
          backgroundColor: w.focused ? fieldFill : c.well,
          boxShadow: gdWellShadowWith(c),
          ...(w.focused ? ringStyle(c.focus) : null),
        })}
      >
        <RnView
          aria-hidden
          pointerEvents="none"
          style={{
            position: 'absolute',
            start: well.iconStart,
            top: 0,
            bottom: 0,
            justifyContent: 'center',
          }}
        >
          <GdIcon name="search" color={c.ink2} />
        </RnView>
        <TextInput
          ref={w.inner}
          {...SEARCH_ATTRS}
          {...(props.listId === undefined ? {} : { 'aria-controls': props.listId })}
          value={props.value}
          onChangeText={props.onChangeText}
          onSubmitEditing={props.onSubmit}
          onFocus={w.onFocus}
          onBlur={w.onBlur}
          placeholder={GD_SEARCH.placeholder}
          placeholderTextColor={c.placeholder}
          style={
            {
              ...w.text,
              position: 'absolute',
              top: 0,
              bottom: 0,
              start: 0,
              end: 0,
              width: '100%',
              height: '100%',
              paddingStart: well.padStart,
              paddingEnd: well.padEnd,
              paddingVertical: 0,
              color: c.ink,
              caretColor: c.ink,
              outlineStyle: 'none',
              textOverflow: 'ellipsis',
            } as unknown as TextStyle
          }
        />
        <GdSearchClear
          shown={w.hasValue}
          onPress={w.clear}
          ink={c.ink2}
          fill={fieldFill}
          edge={c.edge}
          reduced={w.reduced}
        />
        {w.desktop ? (
          <GdSearchKey
            shown={w.keyCapShown}
            ink={c.ink2}
            fill={fieldFill}
            edge={c.edge}
            reduced={w.reduced}
          />
        ) : null}
      </View>
    </RnView>
  );
};
