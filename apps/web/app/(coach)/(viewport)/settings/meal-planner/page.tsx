import type { Metadata } from 'next';
import { MealInstructionsScreen } from '@gymos/app/features/meal-instructions-deck/meal-instructions-screen';

export const metadata: Metadata = { title: 'Meal naming instructions' };

const Page = () => <MealInstructionsScreen />;

export default Page;
