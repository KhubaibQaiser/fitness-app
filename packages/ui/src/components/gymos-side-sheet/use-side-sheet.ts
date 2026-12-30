import { useMedia } from 'tamagui';
import { useSheetGlass } from '../gymos-sheet/use-sheet-glass';

/** From 744 px of window width the side sheet is 480 px of glass; below it, a full-screen solid page. */
export const useSideSheet = () => {
  const media = useMedia();
  const wide = media.tablet === true || media.desktop === true;
  const glass = useSheetGlass(!wide);
  return { wide, glass: wide ? glass : null };
};
