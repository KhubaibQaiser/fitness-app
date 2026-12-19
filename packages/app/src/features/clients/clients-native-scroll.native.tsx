import type { ComponentRef, Ref, RefObject } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

type ScrollRef = ComponentRef<typeof ScrollView>;

/**
 * The scroll view under the native roster's `FlatList`, through its documented `renderScrollComponent`
 * (https://reactnative.dev/docs/virtualizedlist#renderscrollcomponent). The list clones it with its own ref; the
 * model's `scroller` takes the same view, so its jumps (a new result set, the way back) scroll it by the web
 * column's offsets (design.md 4).
 */
export const ClientsNativeScroll = ({
  ref,
  scroller,
  ...props
}: ScrollViewProps & { ref?: Ref<ScrollRef>; scroller: RefObject<ScrollRef | null> }) => (
  <ScrollView
    {...props}
    ref={(node) => {
      scroller.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    }}
  />
);
