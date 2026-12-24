import type { KeyboardEvent, MouseEvent, RefObject } from 'react';
import { GD_GLASS_CLASS } from '../../glass-deck/glass-web-css';
import type { Iso } from '../calendar-math';
import { CalendarDeck } from './calendar-deck';
import { CalendarDeckIcon } from './calendar-deck-icon';
import type { DeckLayout } from './calendar-deck-logic';

export const CalendarDialog = ({
  dialogRef,
  label,
  layout,
  on,
  up,
  reduced,
  value,
  opensOn,
  today,
  min,
  max,
  onPick,
  onCloseButton,
  onCancel,
  onClosed,
  onClick,
  onKeyDown,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  label: string;
  layout: DeckLayout;
  on: boolean;
  up: boolean;
  reduced: boolean;
  value: string;
  opensOn: Iso;
  today: Iso;
  min: Iso;
  max: Iso;
  onPick: (iso: Iso) => void;
  onCloseButton: () => void;
  onCancel: (event: { preventDefault: () => void }) => void;
  onClosed: () => void;
  onClick: (event: MouseEvent<HTMLDialogElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => void;
}) => (
  <dialog
    ref={dialogRef}
    className={[
      'gd-cal',
      GD_GLASS_CLASS,
      layout,
      on ? 'on' : '',
      up && layout === 'pop' ? 'up' : '',
      reduced ? 'rm' : '',
    ]
      .filter(Boolean)
      .join(' ')}
    data-gd-depth="near"
    aria-label={`Choose ${label.toLowerCase()}`}
    onCancel={onCancel}
    onClose={onClosed}
    onClick={onClick}
    onKeyDown={onKeyDown}
  >
    {layout === 'sheet' ? (
      <div className="shead">
        <h2>{label}</h2>
        <button
          type="button"
          className="xb"
          data-press=""
          aria-label="Close"
          onClick={onCloseButton}
        >
          <CalendarDeckIcon name="x" />
        </button>
      </div>
    ) : null}
    <CalendarDeck
      value={value}
      opensOn={opensOn}
      today={today}
      min={min}
      max={max}
      reduced={reduced}
      onPick={onPick}
      label={label}
    />
  </dialog>
);
