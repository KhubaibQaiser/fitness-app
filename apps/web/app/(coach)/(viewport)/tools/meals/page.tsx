import type { Metadata } from 'next';
import { MealsGuideScreen } from '@gymos/app/features/guides-deck/meals-guide-screen';

export const metadata: Metadata = { title: 'How meals are planned' };

const Page = () => <MealsGuideScreen />;
export default Page;
