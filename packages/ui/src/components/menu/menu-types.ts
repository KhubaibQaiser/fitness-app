import type { GymosIcon } from '../../icons';

export type MenuItemSpec = {
  label: string;
  onSelect: () => void;
  icon?: GymosIcon;
  /** Danger text, never the brand tint (O66). */
  destructive?: boolean;
};

export type MenuProps = {
  /** The trigger's accessible name: "More actions for Demo client 14". */
  label: string;
  items: MenuItemSpec[];
  /** What the phone-web sheet and the iOS action sheet are named by: "Demo client 14". */
  title?: string;
};
