import { InboxScreen } from '@gymos/app/features/inbox/inbox-screen';

// The Glass Deck Inbox (S12) owns the viewport and draws after its first client frame (it needs the window and
// the clock). Its list comes from the notifications query; the shell's pulse keeps its counts.
const Page = () => <InboxScreen />;

export default Page;
