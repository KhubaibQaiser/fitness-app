import { useEffect } from 'react';

const layout = { nativeEvent: { layout: { width: 300, height: 100 } } };
const acceptsLayout = (value: unknown): value is (event: typeof layout) => void =>
  typeof value === 'function';

/** Gives a layout request the dimensions used by the Client Page chart tests in jsdom. */
export const useClientPageTestLayout = (onLayout: unknown) => {
  useEffect(
    function deliverLayoutMeasurement() {
      if (acceptsLayout(onLayout))
        onLayout({ nativeEvent: { layout: { ...layout.nativeEvent.layout } } });
    },
    [onLayout],
  );
};
