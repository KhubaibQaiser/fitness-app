'use client';

import { View } from 'tamagui';
import { ClientPageNoteBody } from '../../../client-page/components/client-page-notes/components/client-page-note-body';
import { previewHtml } from '../../today-note-html';
import type { TodayNoteProps } from '../../today-note-props';
import { TODAY_NOTE_STYLE_HREF, todayNoteWebCss } from '../../today-note-web-css';

export const TodayNote = ({ body, preview = false }: TodayNoteProps) => (
  <>
    <style href={TODAY_NOTE_STYLE_HREF} precedence="default">
      {todayNoteWebCss()}
    </style>
    <View
      testID={preview ? 'today-last-note' : 'today-earlier-note'}
      className={preview ? 'gd-today-note one' : 'gd-today-note'}
    >
      <ClientPageNoteBody first body={preview ? previewHtml(body) : body} />
    </View>
  </>
);
