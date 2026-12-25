import { QueryCache } from '@tanstack/react-query';
import { ApiError } from '@gymos/contracts';

const refused = new WeakSet<object>();

const isObject = (data: unknown): data is object => typeof data === 'object' && data !== null;

export const isRefusal = (error: unknown): boolean =>
  error instanceof ApiError && [401, 403, 404].includes(error.status);

export const isRefused = (data: unknown): boolean => isObject(data) && refused.has(data);

export const createReadCache = (): QueryCache =>
  new QueryCache({
    onError: (error, { state }) => {
      if (isRefusal(error) && isObject(state.data)) refused.add(state.data);
    },
    onSuccess: (_answer, { state }) => {
      if (isObject(state.data)) refused.delete(state.data);
    },
  });
