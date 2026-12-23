'use client';

import type { RefObject } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { PageState } from './client-page-view';

/**
 * The strip (design 5.1, shared 9.21, 9.22): the round back button, the state slot (the state, or pinned the
 * name and the short state), the round More button. While loading or failed only Back shows (6.1, 6.2).
 */
export const ClientPageStrip = ({
  name,
  state,
  menuOpen,
  backRef,
  moreRef,
  onBack,
  onMore,
}: {
  name: string | null;
  state: PageState | null;
  menuOpen: boolean;
  backRef: RefObject<HTMLElement | null>;
  moreRef: RefObject<HTMLElement | null>;
  onBack: () => void;
  onMore: () => void;
}) => (
  <View className="strip">
    <button
      ref={backRef as never}
      type="button"
      className="rnd back"
      aria-label="Back to clients"
      aria-keyshortcuts="Escape"
      title="Escape"
      onClick={onBack}
    >
      <span>
        <GdIcon name="chevronLeft" use="kind" color="currentColor" />
      </span>
    </button>
    {state === null || name === null ? null : (
      <>
        <View className="sl">
          <Text className="kind" data-c={state.color}>
            <GdIcon name={state.icon} use="kind" color="currentColor" />
            <span>{state.label}</span>
          </Text>
          <Text className="peek" aria-hidden>
            <b>{name}</b>
            <span>{state.short}</span>
          </Text>
        </View>
        <button
          ref={moreRef as never}
          type="button"
          className="rnd more"
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={onMore}
        >
          <span>
            <GdIcon name="dots" use="dots" color="currentColor" />
          </span>
        </button>
      </>
    )}
  </View>
);
