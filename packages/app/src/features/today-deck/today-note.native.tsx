import { Text } from 'react-native';
import { noteText } from '../client-page/client-page-note';
import type { TodayNoteProps } from './today-note-props';

export const TodayNote = ({ body, textStyle, preview = false }: TodayNoteProps) => (
  <Text style={textStyle} {...(preview ? { numberOfLines: 1 } : {})}>
    {noteText(body)}
  </Text>
);
