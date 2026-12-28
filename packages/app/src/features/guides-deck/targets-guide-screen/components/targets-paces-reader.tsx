'use client';

import { useTargetsPaces } from '../use-targets-paces';
import { TargetsPacesView } from './targets-paces-view';

export const TargetsPacesReader = () => (
  <TargetsPacesView view={useTargetsPaces()} loading={false} />
);
