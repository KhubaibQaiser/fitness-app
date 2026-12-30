import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import type { AccountModel } from '../../use-account-screen';
import { AccountKvRow } from '../account-kv-row.native';

/** Native: Profile (Account 5.11), read only: the workspace and the roles in words. Web: `account-profile-well.tsx`. */
export const AccountProfileWell = ({ m }: { m: AccountModel }) => (
  <GdWellSection icon="user" title="Profile">
    <AccountKvRow first label="Workspace" value={m.who?.org} />
    <AccountKvRow label="Role" value={m.who?.roles} />
  </GdWellSection>
);
