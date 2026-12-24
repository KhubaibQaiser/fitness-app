import { type AppContext } from './http';

export const noStoreByDefault = async (c: AppContext, next: () => Promise<void>) => {
  await next();
  if (!c.res.headers.has('cache-control')) c.header('cache-control', 'private, no-store');
};
