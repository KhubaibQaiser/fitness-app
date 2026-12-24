import type { Metadata } from 'next';
import { TargetsGuideScreen } from '@gymos/app/features/guides-deck/targets-guide-screen';

export const metadata: Metadata = { title: 'How targets work' };

const Page = () => <TargetsGuideScreen />;
export default Page;
