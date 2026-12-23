import { useCallback, type ComponentRef, type Ref, type RefObject } from 'react';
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
}: ScrollViewProps & { ref?: Ref<ScrollRef>; scroller: RefObject<ScrollRef | null> }) => {
  // One callback while its refs stay, so React does not detach and attach the view on every render
  // (https://react.dev/reference/react-dom/components/common#ref-callback).
  const both = useCallback(
    (node: ScrollRef | null) => {
      scroller.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref, scroller],
  );
  return <ScrollView {...props} ref={both} />;
};
