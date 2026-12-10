import { ClientsScreen } from '@gymos/app/features/clients/clients-screen';

// The Glass Deck roster (S03) owns the viewport and draws after its first client frame (it needs the window
// and the day), so nothing is prefetched here: it reads its pages by position on the client.
const Page = () => <ClientsScreen />;

export default Page;
