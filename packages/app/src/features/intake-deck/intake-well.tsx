'use client';

import { useId, type ReactNode } from 'react';
import { IntakeIcon, type IntakeIconName } from './intake-icon';

/**
 * A well in the form pane (shared 9.27): a `section` named by its heading, the 14 px icon and the 12/16 words in
 * `ink-2`, the red asterisk when required (9.11), and a control at the heading row's end when given.
 */
export const IntakeWell = ({
  icon,
  title,
  required = false,
  bad = false,
  action,
  children,
}: {
  icon: IntakeIconName;
  title: string;
  required?: boolean;
  bad?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) => {
  const id = useId();
  const heading = (
    <h3 id={id}>
      <IntakeIcon name={icon} size={14} stroke={2.2} />
      {title}
      {required ? (
        <i className="req" aria-hidden>
          *
        </i>
      ) : null}
    </h3>
  );
  return (
    <section className={bad ? 'well bad' : 'well'} aria-labelledby={id}>
      {action === undefined ? (
        heading
      ) : (
        <span className="hrow">
          {heading}
          {action}
        </span>
      )}
      {children}
    </section>
  );
};
