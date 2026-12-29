# Guides pilot

Khubaib approved a temporary exception to ADR-0036 for the `.gd-guide.rm` rule in `packages/app/src/features/guides-deck/components/guide-screen/guide-web-css.ts`. Its `!important` declarations enforce reduced motion across the guide and its shared components. Revisit the exception when the shared motion styles can be updated together and verified in reduced-motion mode.
