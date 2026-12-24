import { INBOX_STYLE_HREF, inboxWebCss } from './inbox-web-css';

/** Web: the Inbox's focus-ring and mark-button stylesheet. Native has no focus ring to style: `.native.tsx`. */
export const InboxWebStyle = () => (
  <style href={INBOX_STYLE_HREF} precedence="default">
    {inboxWebCss()}
  </style>
);
