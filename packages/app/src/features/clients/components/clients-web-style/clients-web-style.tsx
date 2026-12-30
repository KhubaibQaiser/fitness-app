import { CLIENTS_STYLE_HREF, clientsWebCss } from '../../clients-web-css';

/** Web: the roster's focus-ring stylesheet. Native has no focus ring to style: `.native.tsx`. */
export const ClientsWebStyle = () => (
  <style href={CLIENTS_STYLE_HREF} precedence="default">
    {clientsWebCss()}
  </style>
);
