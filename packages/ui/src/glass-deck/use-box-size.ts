import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** The size a view lays out at, for drawing that needs pixels (the light edge ring, gradient lines). */
export const useBoxSize = () => {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    setSize((prev) =>
      prev !== null && prev.width === layout.width && prev.height === layout.height
        ? prev
        : { width: layout.width, height: layout.height },
    );
  }, []);
  return { size, onLayout };
};
