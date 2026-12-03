'use client';

import { useMe } from '../../api';

/** The signed-in coach's own gym name, or undefined while `me` is loading, has failed, or it is empty. */
export const useOrgName = (): string | undefined => {
  const orgName = useMe().data?.orgName;
  return orgName === '' ? undefined : orgName;
};
