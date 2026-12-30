import type { CaptureResult } from 'posthog-js/dist/module.slim';
import { cleanException } from '@gymos/core/errors';
import { webRoute } from './web-route';

const KEPT = [
  'token',
  'distinct_id',
  '$process_person_profile',
  '$browser',
  '$browser_version',
  '$os',
  '$os_version',
];

export const cleanWebEvent = (
  event: CaptureResult | null,
  pathname: string,
): CaptureResult | null => {
  if (event?.event !== '$exception') return null;
  return {
    uuid: event.uuid,
    event: event.event,
    ...(event.timestamp === undefined ? {} : { timestamp: event.timestamp }),
    properties: {
      ...cleanException(event.properties, KEPT),
      $geoip_disable: true,
      route: webRoute(pathname),
    },
  };
};
