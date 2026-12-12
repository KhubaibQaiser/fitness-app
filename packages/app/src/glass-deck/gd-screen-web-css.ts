export const GD_SCREEN_STYLE_HREF = 'gd-screen';

/** The shell's frame (`ShellFrame`): it lets the document scroll while it holds a screen on the shared layer. */
export const GD_FRAME_CLASS = 'gd-frame';

/** Where the document is the scroller (ADR-0025): phone web, under 1024. */
export const GD_DOC_MEDIA = '(max-width:1023.98px)';

/** The phone dock's clearance under a screen with no scroller foot (shared 9.3: safe area + 84). */
const DOCK_CLEAR_PX = 84;

/**
 * Web: the shared screen layer (ADR-0025, shared 9.33 and 11). From 1024 a screen is the absolute, clipped
 * box it always was, its column (`data-gd-col`) an absolute box inside it that the screen insets, and the
 * window (signed out, no shell) as tall as the window. Under 1024 the document scrolls: the shell's frame
 * grows with its content, the screen root is in the flow from the top safe area (it clips, as the window
 * did, but does not scroll), its column is in the flow and the shared scroller is no scroller
 * (`overflow: clip`, so its sides still clip as before); the dock is fixed above the bottom safe area. The
 * sky (owner ruling 2026-12-11, ADR-0025): in the installed app it stays fixed behind at `z-index: -1`,
 * which WebKit's edge sampling passes over (`NegativeZIndex` in `LocalFrameView::fixedContainerEdges`), so
 * content passes under the bars over it, edge to edge. In a browser tab Safari clips fixed layers to the
 * layout viewport, which ends at its bars, so there the sky is absolute over the whole screen root and
 * scrolls with the page under the bars. Only the signed-out window isolates (keeping its sky above the page
 * background); in the shell the frame is the stacking context, so a sheet and its scrim still cover the
 * dock. The frame switches only while it holds a screen on this layer (`:has`), so screens not moved yet
 * keep their own scroller. Doubled selectors outrank the one-class atomic styles of Tamagui and
 * React Native Web whatever order the sheets load in.
 */
export const gdScreenWebCss = (): string => {
  const R = '[data-gd-screen][data-gd-screen]';
  const C = '[data-gd-col][data-gd-col]';
  const F = `.${GD_FRAME_CLASS}.${GD_FRAME_CLASS}:has([data-gd-screen])`;
  return (
    `${R}{position:absolute;inset:0;overflow:hidden;}` +
    `${R}[data-gd-screen=window]{position:relative;inset:auto;}` +
    // Only from 1024 is the window as tall as the window; under 1024 it grows with its content.
    `@media not all and ${GD_DOC_MEDIA}{${R}[data-gd-screen=window]{height:var(--gd-window-h);}}` +
    `${C}{position:absolute;}` +
    `@media ${GD_DOC_MEDIA}{` +
    `${F}{height:auto!important;min-height:var(--gd-window-h);overflow:visible!important;}` +
    `${F} [data-gd-nav]{position:fixed!important;}` +
    `${R}{position:relative;inset:auto;height:auto;min-height:var(--gd-window-h);overflow:clip;padding-top:var(--gd-safe-t);}` +
    `${R}[data-gd-screen=window]{isolation:isolate;}` +
    `${R}[data-gd-dock]{padding-bottom:calc(var(--gd-safe-b) + ${DOCK_CLEAR_PX}px);}` +
    `${R} .gd-sky{position:fixed;inset:0 0 auto;height:100lvh;z-index:-1;}` +
    `${C}{position:relative;inset:auto;flex:1 0 auto;}` +
    `${R} [data-gd-scroll][data-gd-scroll]{flex:1 0 auto;overflow:clip;transform:none;overscroll-behavior:auto;border-radius:0;}` +
    `}` +
    `@media ${GD_DOC_MEDIA} and (display-mode:browser){${R} .gd-sky{position:absolute;inset:0;height:auto;}}`
  );
};
