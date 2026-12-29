'use client';

import { useLayoutEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { isRtl, thumbPlace } from '@gymos/ui';

export const usePaletteLens = (activeId: string | undefined, listKey: string) => {
  const { width } = useWindowDimensions();
  const layout = `${listKey} ${width}`;
  const [lens, setLens] = useState({
    place: thumbPlace(null, 0, false),
    activeId,
    layout: '',
    jump: true,
  });
  useLayoutEffect(
    function syncLensToActiveRow() {
      const row = activeId === undefined ? null : document.getElementById(activeId);
      const box =
        row === null
          ? null
          : {
              x: row.offsetLeft,
              y: row.offsetTop,
              width: row.offsetWidth,
              height: row.offsetHeight,
            };
      const place = thumbPlace(box, row?.offsetParent?.clientWidth ?? 0, isRtl());
      setLens((was) => ({
        place,
        activeId,
        layout,
        jump: was.layout !== layout || (was.jump && was.activeId === activeId),
      }));
      row?.scrollIntoView({ block: 'nearest' });
    },
    [activeId, layout],
  );
  return lens;
};
