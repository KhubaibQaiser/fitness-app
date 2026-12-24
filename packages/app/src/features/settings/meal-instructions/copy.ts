/** Words and the toolbar that the loaded form and its skeleton both draw. */
export const PAGE_TITLE = 'Meal AI Planner';
export const PAGE_SUBTITLE =
  'Your own instructions for how the AI names and describes meals — never portions or macros';
export const INSTRUCTIONS_NOTE =
  'Applies to your generated plans only, taking precedence over any workspace defaults. Never affects calories, macros, or which foods are picked — only how meals are named and described.';
export const FIELD_LABEL = 'Your instructions';
export const NEWER_VERSION_NOTICE = 'A newer saved version exists. Saving will replace it.';

/** Insert-shortcut toolbar: appends a markdown-subset template a coach can then edit in place. */
export const TOOLBAR: { label: string; snippet: (draft: string) => string }[] = [
  { label: 'Bold', snippet: (d) => `${d}${d.length > 0 ? '\n' : ''}**bold text**` },
  { label: 'Italic', snippet: (d) => `${d}${d.length > 0 ? '\n' : ''}_italic text_` },
  { label: 'Heading', snippet: (d) => `${d}${d.length > 0 ? '\n' : ''}# Heading` },
  { label: 'Bullet', snippet: (d) => `${d}${d.length > 0 ? '\n' : ''}- List item` },
];
