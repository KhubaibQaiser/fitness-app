import { View } from 'react-native';

/** The height the mocked views report to a synchronous layout read; a test sets it before a commit. */
export const layoutRead = { height: 0 };

/**
 * jest only. React Native's jest preset mocks `View` as a class with the old native methods (`measure`,
 * `measureInWindow`, …) but not the New Architecture's DOM `getBoundingClientRect`
 * (https://reactnative.dev/blog/2024/10/23/the-new-architecture-is-here, `useLayoutEffect`), which Tools' panes
 * read in a layout effect. This gives the mocked class that method, reporting `layoutRead.height`.
 */
export const withLayoutRead = () => {
  const proto: unknown = Reflect.get(View, 'prototype');
  if (typeof proto !== 'object' || proto === null)
    throw new Error(
      "withLayoutRead: the jest View mock has no prototype; React Native's preset changed",
    );
  Reflect.set(proto, 'getBoundingClientRect', () => ({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: layoutRead.height,
    width: 0,
    height: layoutRead.height,
  }));
};
