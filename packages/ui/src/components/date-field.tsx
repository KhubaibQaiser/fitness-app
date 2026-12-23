'use client';

import { useId, type ReactNode, type RefObject } from 'react';
import { GlassDeckVarsStyle } from '../glass-deck/glass-deck-vars-style';
import { GD_GLASS_STYLE_HREF, glassDeckWebCss } from '../glass-deck/glass-web-css';
import { CalendarDeckIcon } from './calendar-deck/calendar-deck-icon';
import {
  CALENDAR_DECK_STYLE_HREF,
  calendarDeckWebCss,
} from './calendar-deck/calendar-deck-web-css';
import { CalendarDialog } from './calendar-deck/calendar-dialog';
import { useDeckDateField } from './calendar-deck/use-deck-date-field';
import { shortDate } from './calendar-math';

export { calendarDateYearsAgo, todayCalendarDate, toCalendarDate } from './calendar-date';

export type DateFieldTrigger = {
  ref: RefObject<HTMLButtonElement | null>;
  expanded: boolean;
  toggle: () => void;
};

type DateFieldProps = {
  label: string;
  /** A calendar date, `YYYY-MM-DD`, or '' when empty. */
  value: string;
  onChange: (isoDate: string) => void;
  error?: string | null;
  /** Native only: the web field's line is the date in words and the age (9.58, O453). */
  hint?: string | null;
  helper?: string | undefined;
  required?: boolean;
  /** Latest allowed day; later days are dimmed and cannot be picked. */
  maxDate?: string;
  /** Earliest allowed day; also where the year list starts (about 120 years back by default). */
  minDate?: string;
  opensOn?: string;
  trigger?: (field: DateFieldTrigger) => ReactNode;
};

/**
 * Web: the kit date field in Glass Deck (shared design.md 9.58; O117, O118, O452 to O456). The field well as one
 * button, the date day first, a calendar icon; under it the date in words and the age once chosen, or the error in
 * its place. It opens the calendar panel: a sheet under 1024, a popover under the field from there. Native keeps
 * the F5 look: `date-field.native.tsx`.
 */
export const DateField = ({
  label,
  value,
  onChange,
  error = null,
  hint: _nativeOnly,
  helper: ownHelper,
  required = false,
  maxDate,
  minDate,
  opensOn,
  trigger,
}: DateFieldProps) => {
  const id = useId();
  const f = useDeckDateField({ value, onChange, minDate, maxDate });
  const labelId = `${id}-label`;
  const lineId = `${id}-line`;
  const helper = ownHelper ?? f.helper;
  const line = error ?? helper;
  const css = (
    <>
      <GlassDeckVarsStyle />
      <style href={GD_GLASS_STYLE_HREF} precedence="default">
        {glassDeckWebCss()}
      </style>
      <style href={CALENDAR_DECK_STYLE_HREF} precedence="default">
        {calendarDeckWebCss()}
      </style>
    </>
  );
  const panel =
    f.panel === null ? null : (
      <CalendarDialog
        dialogRef={f.dialogRef}
        label={label}
        layout={f.panel.layout}
        on={f.on}
        up={f.up}
        reduced={f.reduced}
        value={value}
        opensOn={opensOn ?? f.panel.today}
        today={f.panel.today}
        min={f.panel.min}
        max={f.panel.max}
        onPick={f.pick}
        onCloseButton={f.close}
        onCancel={f.onCancel}
        onClosed={f.onClosed}
        onClick={f.onDialogClick}
        onKeyDown={f.onDialogKey}
      />
    );
  if (trigger !== undefined)
    return (
      <span style={{ display: 'contents' }}>
        {css}
        {trigger({ ref: f.fieldRef, expanded: f.expanded, toggle: f.toggle })}
        {panel}
      </span>
    );
  return (
    <div
      className={['gd-date', error ? 'bad' : '', f.reduced ? 'rm' : ''].filter(Boolean).join(' ')}
    >
      {css}
      <button
        ref={f.fieldRef}
        type="button"
        className="dfld"
        aria-haspopup="dialog"
        aria-expanded={f.expanded}
        aria-labelledby={`${labelId} ${labelId}-value`}
        aria-describedby={line === null ? undefined : lineId}
        aria-invalid={error ? true : undefined}
        onClick={f.toggle}
        onKeyDown={f.onFieldKey}
      >
        <span className="lb" id={labelId}>
          {label}
          {required ? (
            <i className="req" aria-hidden="true">
              *
            </i>
          ) : null}
        </span>
        <span className="val" id={`${labelId}-value`}>
          {value ? shortDate(value) : ''}
        </span>
        <CalendarDeckIcon name="calendar" />
      </button>
      {error ? (
        <p className="msg" id={lineId}>
          <CalendarDeckIcon name="warn" />
          <span>{error}</span>
        </p>
      ) : helper === null ? null : (
        <p className="hlp" id={lineId}>
          {helper}
        </p>
      )}
      {panel}
    </div>
  );
};
