/** The option a shared choice control's `onChange` id names, typed; undefined for an id it does not hold. */
export const pickOption = <T extends string>(
  options: readonly { id: T; label: string }[],
  id: string,
): T | undefined => options.find((o) => o.id === id)?.id;

/** What the screen focuses when a choice fails: the control's first button (design section 6). */
export const choiceTarget =
  (register: (el: { focus: (options?: FocusOptions) => void } | null) => void) =>
  (el: HTMLElement | null) =>
    register(
      el === null
        ? null
        : {
            focus: (options?: FocusOptions) =>
              el.querySelector<HTMLElement>('[role=button]')?.focus(options),
          },
    );
