const listeners = new Set<() => void>();

export const onLeaving = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const tellLeaving = (): void => listeners.forEach((listener) => listener());
