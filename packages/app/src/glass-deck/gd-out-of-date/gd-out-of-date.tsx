'use client';

import { View } from 'tamagui';
import { GD_MS, GD_UNSURE, GdStatusDisc } from '@gymos/ui';
import { useGdSheetPresence } from '../gd-sheet/use-gd-sheet-presence';
import { GD_OUT_OF_DATE_STYLE_HREF, gdOutOfDateCss } from './gd-out-of-date-css';
import { useFocusInPart } from './use-focus-in-part';
import type { OutOfDate } from './use-out-of-date';

export const GdOutOfDate = ({
  isShown,
  isTrying,
  onTry,
  hasTitleRow = true,
}: OutOfDate & { hasTitleRow?: boolean }) => {
  const { mounted, shown } = useGdSheetPresence(isShown, GD_MS.move);
  const place = useFocusInPart(isShown);
  const press = () => {
    if (!isTrying) onTry();
  };
  const disc = <GdStatusDisc mark={GD_UNSURE} size={20} use="outOfDate" />;
  return (
    <View
      ref={place}
      role="status"
      tabIndex={-1}
      className={hasTitleRow ? 'gd-ood' : 'gd-ood bare'}
    >
      <style href={GD_OUT_OF_DATE_STYLE_HREF} precedence="default">
        {gdOutOfDateCss()}
      </style>
      {mounted ? (
        <span className={shown ? 'm on' : 'm'}>
          <span className="one">
            {disc}
            <span>Out of date</span>
            <button
              type="button"
              className="try"
              aria-disabled={isTrying || undefined}
              onClick={press}
            >
              {isTrying ? 'Trying…' : 'Try again'}
            </button>
          </span>
          <button
            type="button"
            className="dot"
            aria-label={isTrying ? 'Trying…' : 'Out of date. Try again'}
            aria-disabled={isTrying || undefined}
            onClick={press}
          >
            {disc}
          </button>
        </span>
      ) : null}
    </View>
  );
};
