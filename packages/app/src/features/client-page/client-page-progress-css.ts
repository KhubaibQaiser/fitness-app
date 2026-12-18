/**
 * Web: Progress's rules (design 4, 5.8, 5.10, 7.11; the v2 file's `.pgs`, `.qfig`, `.qrec` rules), scoped under the
 * page's root `T`, reading only the `--gd-*` tokens. The chart itself is the shared weigh-in chart's.
 */
export const clientPageProgressCss = (T: string): string =>
  `${T} .pgs{display:block;}${T} .pgs:focus{outline:none;}` +
  `${T} .pgs .metric{margin-top:8px;}` +
  `${T} .qfig{margin-top:16px;}` +
  `${T} .qpb{position:relative;}` +
  `${T} .qcap.on .roll{color:var(--gd-ink);font-weight:500;}` +
  `${T} .qcap small{font:inherit;color:var(--gd-ink2);font-weight:400;}` +
  // The scrubber over the plot and the weave, from the label column's right edge (5.8, `.qscr`).
  `${T} .qscr{position:absolute;left:40px;right:4px;top:28px;display:block;border-radius:8px;cursor:crosshair;touch-action:pan-y;}` +
  `${T} .qscr:focus-visible{outline-offset:4px;}` +
  // The check-in in hand (7.11): its mark fades in and out over 140 ms, 120 under reduced motion; it moves at once.
  `${T} .qpb [data-gdq=hand]{transition:opacity 140ms linear;}${T}.rm .qpb [data-gdq=hand]{transition-duration:120ms;}` +
  `@media (prefers-reduced-motion:reduce){${T} .qpb [data-gdq=hand]{transition-duration:120ms;}}` +
  `${T} .pgs .lg svg{width:18px;height:8px;overflow:visible;}` +
  `${T} .pgs .lg svg path{fill:none;stroke-width:1.25;stroke-linecap:round;}` +
  // The record (5.10).
  `${T} .qlh{display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:24px;min-height:40px;}` +
  `${T} .qlh p{font-size:13px;line-height:20px;color:var(--gd-ink2);}` +
  `${T} .qflt{flex:none;}` +
  `${T} .qrec{margin-top:8px;}` +
  `${T} .qtl{list-style:none;margin:0;padding:0;animation:gdcp-qfade 240ms cubic-bezier(.22,1,.36,1) both;}` +
  `@keyframes gdcp-qfade{from{opacity:0;}}` +
  `${T} .qtl>li{position:relative;display:block;border-top:1px solid var(--gd-rule);}` +
  `${T} .qtl>li:first-child,${T} .qtl>li.qtoday,${T} .qtl>li.qtoday+li{border-top:0;}` +
  `${T} .qtl>li.qfu{border-top-style:dashed;}${T} .qtl>li.qfu:first-child{border-top:0;}` +
  // The plate (the row in hand): on the row hovered, focused, open or picked on the chart, and while pressed.
  `${T} .qtl>li::before{content:"";position:absolute;inset:3px -8px;border-radius:12px;background:var(--gd-thumb);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge);opacity:0;pointer-events:none;transition:opacity 140ms linear;}` +
  `${T} .qtl>li.lit::before,${T} .qtl>li.is-open::before,${T} .qtl>li:has(>.qrw:active)::before{opacity:1;}` +
  `${T} :where(button.qrw,button.qmore,button.rgo){all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;}` +
  `${T} .qrw{position:relative;width:100%;min-height:60px;padding:8px 0;display:grid;grid-template-columns:minmax(0,1fr) auto 20px;gap:0 12px;align-items:center;text-align:left;border-radius:10px;font-size:14px;line-height:20px;color:var(--gd-ink);}` +
  `${T} span.qrw{grid-template-columns:minmax(0,1fr) auto;}` +
  `${T} .qrw .rd,${T} .qrw .rwt{font-weight:500;}` +
  `${T} .qrw .rwt,${T} .qrw .rc{text-align:right;white-space:nowrap;}` +
  `${T} .qrw .rc{grid-column:2;grid-row:2;color:var(--gd-ink2);}` +
  `${T} .qrw .rv{grid-column:1;grid-row:2;display:flex;flex-direction:row;align-items:center;gap:6px;color:var(--gd-ink2);min-width:0;}` +
  `${T} .qrw .rv>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}${T} .qrw .rv>svg{flex:none;}` +
  `${T} .qrw .rv.k-flag{color:var(--gd-flag);font-weight:500;}${T} .qrw .rv.k-over{color:var(--gd-over);font-weight:500;}` +
  `${T} .qrw .rch{grid-column:3;grid-row:1/span 2;display:grid;place-items:center;width:20px;height:20px;color:var(--gd-ink2);transition:transform 390ms var(--sp-ui);}` +
  `${T} .is-open>.qrw .rch{transform:rotate(180deg);}` +
  `${T} .qrw:focus-visible{outline-offset:2px;}` +
  `${T} .qfu .qrw{color:var(--gd-ink2);}${T} .qfu .qrw .rd{color:var(--gd-ink);}` +
  `${T} .rgo{grid-column:2;grid-row:1/span 2;display:flex;align-items:center;height:44px;padding:0 16px;border-radius:14px;font-size:15px;font-weight:500;background:var(--gd-lens);color:var(--gd-on-lens);}` +
  `${T} .rgo:focus-visible{outline-offset:-4px;}` +
  // An open row's body (shared 9.40's motion): its grid row from 0fr to 1fr on the layout spring.
  `${T} .qrbd{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity 240ms ease,visibility 0s var(--t-lay);}` +
  `${T} .is-open>.qrbd{grid-template-rows:1fr;opacity:1;visibility:visible;transition:grid-template-rows var(--t-lay) var(--sp-lay),opacity 240ms ease;}` +
  `${T} .qrbi{position:relative;display:flex;flex-direction:column;align-items:flex-start;min-height:0;overflow:hidden;}` +
  `${T} .qrbd p{font-size:14px;line-height:20px;max-width:70ch;text-wrap:pretty;padding-top:2px;}` +
  `${T} .qrbd p b{font-weight:650;}${T} .qrbd p+p{padding-top:8px;}${T} .qrbd p.q{color:var(--gd-ink2);}` +
  `${T} .qrbd .nl{display:flex;flex-direction:row;align-items:center;gap:6px;font:500 12px/16px var(--f-ui);color:var(--gd-ink2);padding-top:10px;}` +
  `${T} .qrbd .lnk{margin:8px 0 12px;}` +
  `${T} .qtl>li.qtoday{display:flex;flex-direction:row;align-items:center;gap:10px;min-height:36px;font:500 12px/16px var(--f-ui);}` +
  `${T} .qtoday::after{content:"";flex:1;height:1px;background:var(--gd-rule);}` +
  `${T} .qtoday i{flex:none;width:9px;height:9px;margin-left:-1px;border-radius:50%;background:var(--gd-lens);box-shadow:0 0 0 3px color-mix(in srgb,var(--gd-lens) 18%,transparent);}` +
  `${T} .qtoday small{font:inherit;font-weight:400;color:var(--gd-ink2);}` +
  `${T} .qmore{display:flex;align-items:center;justify-content:center;width:100%;margin:8px 0 12px;height:44px;border-radius:14px;font-size:15px;font-weight:500;color:var(--gd-ink);background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
  `${T} .qmore:focus-visible{outline-offset:-4px;}` +
  `${T} .sk .qskp{height:176px;}` +
  `@media (hover:hover){${T} .qrw[aria-expanded]:hover .rd{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--gd-rule);}}` +
  `@media (max-width:1023px){${T} .qcap small{display:none;}}` +
  `${T}.rm .qtl{animation-duration:120ms;}${T}.rm .qrbd{transition:opacity 120ms linear,visibility 0s;}${T}.rm .qrw .rch{transition:none;}` +
  `@media (prefers-reduced-motion:reduce){${T} .qrbd{transition:opacity 120ms linear,visibility 0s;}${T} .qrw .rch{transition:none;}}` +
  // From 1024: the figure block pins under the sections row (4), with two coats of the bar fill while it is stuck.
  `@media (min-width:1024px){` +
  `${T} .sk .qskp{height:264px;}` +
  // The page skeleton's sections block on the desktop track (48 tall, at the text inset, 16 under the name, 12 over the step or
  // the section); its caption bar 16 over the plot box. Measured within 1 px of the loaded row, the step's top and
  // Progress's metric and plot at 1100 and 1440 (s05c-v3-shift.mjs).
  `${T} .sk .sks{height:48px!important;margin:16px 0 12px!important;}` +
  `${T} .sk.pg .r-main>.sk.in>i:nth-child(2){margin-top:16px!important;}` +
  `${T} .qfig{position:sticky;top:var(--qtop,107px);z-index:4;margin:8px -12px 0;padding:8px 12px 12px;border-radius:0 0 20px 20px;transition:background-color var(--t-move),box-shadow var(--t-move);}` +
  `${T}.qstuck .qfig,${T}.qstuck .strip,${T}.qstuck .secw{background:linear-gradient(var(--gd-bar),var(--gd-bar)),var(--gd-bar);}` +
  `${T}.qstuck .qfig{-webkit-backdrop-filter:blur(22px) saturate(1.6);backdrop-filter:blur(22px) saturate(1.6);box-shadow:0 1px 0 var(--gd-edge),0 16px 24px -20px var(--gd-lift-sh);}` +
  `${T}.qstuck .secw{box-shadow:none;border-radius:0;}` +
  `}` +
  // From 1280 the name is 40/44 and the metric 56 (5.2, 5.8), and so are their skeleton blocks.
  `@media (min-width:1280px){` +
  `${T} .sk.pg>.in>i:first-child{height:44px!important;}` +
  `${T} .sk.pg .r-main>.sk.in>i:first-child{height:56px!important;}` +
  `}`;
