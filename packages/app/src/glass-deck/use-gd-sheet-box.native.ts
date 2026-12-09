import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { gdSheetPhoneBox } from '@gymos/ui';

/** The native bottom sheet's place from the safe areas and the window (9.6): its bottom offset and its height cap. */
export const useGdSheetBox = () => {
  const { top, bottom } = useSafeAreaInsets();
  return gdSheetPhoneBox({ top, bottom }, useWindowDimensions().height);
};
