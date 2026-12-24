import { findPhoneNumbersInText } from 'libphonenumber-js/max';
import { find } from 'linkifyjs';

const isWrittenAsLink = (value: string): boolean =>
  /^(?:https?:\/\/|mailto:|www\.)/i.test(value) || value.includes('/');

export const hasContactDetails = (text: string): boolean =>
  find(text).some(({ type, value }) => type === 'email' || isWrittenAsLink(value)) ||
  findPhoneNumbersInText(text, 'PK').length > 0;
