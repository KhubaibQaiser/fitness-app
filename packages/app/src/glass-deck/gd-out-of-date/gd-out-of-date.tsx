'use client';

import { View } from 'tamagui';
import { GD_MS, GD_UNSURE, GdStatusDisc } from '@gymos/ui';
import { useGdSheetPresence } from '../use-gd-sheet-presence';
import { GD_OUT_OF_DATE_STYLE_HREF, gdOutOfDateCss } from './gd-out-of-date-css';
import { useFocusInPart } from './use-focus-in-part';
import type { OutOfDate } from './use-out-of-date';

export const GdOutOfDate = ({ isShown, isTrying, onTry }: OutOfDate) => {
  const { mounted, shown } = useGdSheetPresence(isShown, GD_MS.move);
  const place = useFocusInPart(isShown);
  return (
    <View ref={place} role="status" tabIndex={-1} className="gd-ood">
      <style href={GD_OUT_OF_DATE_STYLE_HREF} precedence="default">
        {gdOutOfDateCss()}
      </style>
      {mounted ? (
        <span className={shown ? 'm on' : 'm'}>
          <GdStatusDisc mark={GD_UNSURE} size={20} use="outOfDate" />
          <span>Out of date</span>
          <button
            type="button"
            className="try"
            aria-disabled={isTrying || undefined}
            onClick={() => {
              if (!isTrying) onTry();
            }}
          >
            {isTrying ? 'Trying…' : 'Try again'}
          </button>
        </span>
      ) : null}
    </View>
  );
};
