import { isPlainNote } from '../client-page/client-page-note';

const LINK_TAG = /<\/?a(?:\s[^>]*)?>/gi;
const EMPTY_START = /^(?:\s|<br\s*\/?>|<p>\s*(?:<br\s*\/?>\s*)?<\/p>)+/i;

export const previewHtml = (body: string): string => {
  const words = body.replace(LINK_TAG, '').replace(EMPTY_START, '');
  return isPlainNote(words) && !isPlainNote(body) ? `<p>${words}</p>` : words;
};
