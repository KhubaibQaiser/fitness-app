'use client';

import { createElement, type ReactElement } from 'react';
import { MenuLines as MenuLinesRaw } from './components/menu-lines';
import {
  Activity as ActivityRaw,
  AlertTriangle as AlertTriangleRaw,
  ArrowLeft as ArrowLeftRaw,
  Bell as BellRaw,
  Calendar as CalendarRaw,
  Check as CheckRaw,
  ChevronLeft as ChevronLeftRaw,
  ChevronRight as ChevronRightRaw,
  CircleAlert as CircleAlertRaw,
  CircleCheck as CircleCheckRaw,
  CircleUser as CircleUserRaw,
  ClipboardList as ClipboardListRaw,
  Clock as ClockRaw,
  Compass as CompassRaw,
  Download as DownloadRaw,
  Dumbbell as DumbbellRaw,
  Flag as FlagRaw,
  Home as HomeRaw,
  Inbox as InboxRaw,
  Info as InfoRaw,
  ListChecks as ListChecksRaw,
  MessageCircle as MessageCircleRaw,
  Moon as MoonRaw,
  MoreHorizontal as MoreHorizontalRaw,
  Pencil as PencilRaw,
  Plus as PlusRaw,
  Scale as ScaleRaw,
  Search as SearchRaw,
  SearchX as SearchXRaw,
  Settings as SettingsRaw,
  ShieldAlert as ShieldAlertRaw,
  Sun as SunRaw,
  Target as TargetRaw,
  UserPlus as UserPlusRaw,
  Users as UsersRaw,
  Utensils as UtensilsRaw,
  WifiOff as WifiOffRaw,
  Wrench as WrenchRaw,
  X as XRaw,
} from './icon-set';

/**
 * Minimal icon props — keep this shallow. Deep Tamagui `IconProps` generics
 * often become an ESLint "error type" when re-exported into packages/app.
 */
export type GymosIconProps = {
  size?: number | string;
  color?: string;
  opacity?: number;
};

export type GymosIcon = (props: GymosIconProps) => ReactElement | null;

/**
 * The generated icons (`./icon-set`, Lucide glyphs via `tamagui icons add`) type their props as
 * Tamagui `IconProps`. Normalize to GymosIcon at this package boundary so feature code never sees them.
 */
const fromLucide =
  (Raw: GymosIcon): GymosIcon =>
  (props) =>
    createElement(Raw, props);

export const Activity: GymosIcon = fromLucide(ActivityRaw);
export const AlertTriangle: GymosIcon = fromLucide(AlertTriangleRaw);
export const ArrowLeft: GymosIcon = fromLucide(ArrowLeftRaw);
export const Bell: GymosIcon = fromLucide(BellRaw);
export const Calendar: GymosIcon = fromLucide(CalendarRaw);
export const Check: GymosIcon = fromLucide(CheckRaw);
export const ChevronLeft: GymosIcon = fromLucide(ChevronLeftRaw);
export const ChevronRight: GymosIcon = fromLucide(ChevronRightRaw);
export const CircleAlert: GymosIcon = fromLucide(CircleAlertRaw);
export const CircleCheck: GymosIcon = fromLucide(CircleCheckRaw);
export const CircleUser: GymosIcon = fromLucide(CircleUserRaw);
export const ClipboardList: GymosIcon = fromLucide(ClipboardListRaw);
export const Clock: GymosIcon = fromLucide(ClockRaw);
export const Compass: GymosIcon = fromLucide(CompassRaw);
export const Download: GymosIcon = fromLucide(DownloadRaw);
export const Dumbbell: GymosIcon = fromLucide(DumbbellRaw);
export const Flag: GymosIcon = fromLucide(FlagRaw);
export const Home: GymosIcon = fromLucide(HomeRaw);
export const Inbox: GymosIcon = fromLucide(InboxRaw);
export const Info: GymosIcon = fromLucide(InfoRaw);
export const ListChecks: GymosIcon = fromLucide(ListChecksRaw);
export const MessageCircle: GymosIcon = fromLucide(MessageCircleRaw);
export const Moon: GymosIcon = fromLucide(MoonRaw);
export const MenuLines: GymosIcon = fromLucide(MenuLinesRaw);
export const MoreHorizontal: GymosIcon = fromLucide(MoreHorizontalRaw);
export const Plus: GymosIcon = fromLucide(PlusRaw);
export const Pencil: GymosIcon = fromLucide(PencilRaw);
export const Scale: GymosIcon = fromLucide(ScaleRaw);
export const Search: GymosIcon = fromLucide(SearchRaw);
export const SearchX: GymosIcon = fromLucide(SearchXRaw);
export const Settings: GymosIcon = fromLucide(SettingsRaw);
export const ShieldAlert: GymosIcon = fromLucide(ShieldAlertRaw);
export const Sun: GymosIcon = fromLucide(SunRaw);
export const Target: GymosIcon = fromLucide(TargetRaw);
export const UserPlus: GymosIcon = fromLucide(UserPlusRaw);
export const Users: GymosIcon = fromLucide(UsersRaw);
export const Utensils: GymosIcon = fromLucide(UtensilsRaw);
export const WifiOff: GymosIcon = fromLucide(WifiOffRaw);
export const Wrench: GymosIcon = fromLucide(WrenchRaw);
export const X: GymosIcon = fromLucide(XRaw);
