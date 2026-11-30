'use client';

import { ClipboardList, Icon, Settings, Users, Wrench, type GymosIcon } from '@gymos/ui';
import type { PrimaryNavHref } from './primary-nav';

// Web glyphs for the native symbols (O71): checklist, person.2, wrench.and.screwdriver, person.crop.circle.
// Interim: the kit has no ListChecks or CircleUser yet; ClipboardList and Settings stand in until the
// coordinator rules on adding the mock's glyphs to packages/ui (F6 report).
const ICONS: Record<PrimaryNavHref, GymosIcon> = {
  '/': ClipboardList,
  '/clients': Users,
  '/tools': Wrench,
  '/settings': Settings,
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
