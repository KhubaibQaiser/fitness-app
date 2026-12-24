export const pickOption = <T extends string>(
  options: readonly { id: T; label: string }[],
  id: string,
): T | undefined => options.find((o) => o.id === id)?.id;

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
