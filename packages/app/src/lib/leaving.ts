const listeners = new Set<(to: string | null) => void>();

export const onLeaving = (listener: (to: string | null) => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const tellLeaving = (to: string | null): void =>
  listeners.forEach((listener) => listener(to));
