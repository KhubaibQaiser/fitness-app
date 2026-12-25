import type { Metadata } from 'next';
import { IntakeScreen } from '@gymos/app/features/intake-deck/intake-screen';

export const metadata: Metadata = { title: 'New client' };

const Page = () => <IntakeScreen />;
export default Page;
