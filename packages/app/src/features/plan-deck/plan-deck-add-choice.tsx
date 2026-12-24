'use client';

import type { RefObject } from 'react';
import { GdIcon } from '@gymos/ui';

export const PlanDeckAddChoice = ({
  icon,
  title,
  line,
  buttonRef,
  onPress,
}: {
  icon: 'swap' | 'edit';
  title: string;
  line: string;
  buttonRef?: RefObject<HTMLButtonElement | null>;
  onPress: () => void;
}) => (
  <li>
    <button ref={buttonRef} type="button" onClick={onPress}>
      <span className="ic5">
        <GdIcon name={icon} color="currentColor" />
      </span>
      <b>{title}</b>
      <small>{line}</small>
      <span className="go">
        <GdIcon name="rightArrow" use="addNote" color="currentColor" />
      </span>
    </button>
  </li>
);
