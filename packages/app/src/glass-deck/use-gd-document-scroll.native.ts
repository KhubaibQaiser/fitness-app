import type { ComponentRef, Ref } from 'react';
import type { ScrollView, ScrollViewProps } from 'react-native';

type Bind = {
  ref: Ref<ComponentRef<typeof ScrollView>> | undefined;
  onScroll: ScrollViewProps['onScroll'] | undefined;
  onLayout: ScrollViewProps['onLayout'] | undefined;
};

/** Native: the scroll view is always its own scroller (ADR-0025); everything passes through. */
export const useGdDocumentScroll = (bind: Bind) => bind;
