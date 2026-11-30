'use client';

import { CircleUser, Icon, ListChecks, Users, Wrench, type GymosIcon } from '@gymos/ui';
import type { PrimaryNavHref } from './primary-nav';

// Web glyphs for the native symbols (O71): checklist, person.2, wrench.and.screwdriver, person.crop.circle.
const ICONS: Record<PrimaryNavHref, GymosIcon> = {
  '/': ListChecks,
  '/clients': Users,
  '/tools': Wrench,
  '/settings': CircleUser,
};

export const NavIcon = ({
  href,
  color,
  size = 22,
}: {
  href: PrimaryNavHref;
  color: string;
  size?: number;
}) => <Icon icon={ICONS[href]} size={size} color={color} />;
