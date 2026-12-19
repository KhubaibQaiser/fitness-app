/**
 * Web: the loading skeleton's sizes (design 6, state 1), scoped under the page's root `T`. Every drawn block is the
 * size of the loaded part that takes its place, at 390 and 1440 (measured within 1 px by `getBoundingClientRect`,
 * O418): the name, the sections, the step plate, the figure's metric, plot and pace, Progress's caption row and plot,
 * and Plan's head, kcal, bar, key and action. Text bars are narrower than their line boxes on purpose. Nothing is
 * drawn for what sits below the figure: the space fills when the data arrives (state 1's stated exception).
 */
export const clientPageSkeletonCss = (T: string): string =>
  // The step plate: one step, its sentence and its 46 button (56 from 1024), and the 12 under it.
  `${T} .sk .skst{height:124px;margin-bottom:12px;border-radius:20px;}` +
  // The metric as the page lays it out: the number, "kg" and the caption wrap as they do loaded (5.5).
  `${T} .sk .skm{align-items:flex-end;}` +
  `${T} .sk .skn{width:97px;height:48px;}${T} .sk .sku{width:23px;height:24px;}${T} .sk .skc{width:193px;height:20px;}` +
  // The figure's plot box with its caption row (132 and 28), and the pace sentence in two lines on a phone.
  `${T} .sk .skf{height:160px;margin-top:16px;}` +
  `${T} .sk .skpc{display:flex;flex-direction:column;margin-top:12px;}` +
  `${T} .sk .skpc i{height:16px;margin:4px 0;}${T} .sk .skpc i:last-child{width:60%;}` +
  // Progress: the caption row 16 under the metric, then the plot 8 under it (5.8).
  `${T} .sk .skpm{margin-top:8px;}` +
  `${T} .sk .skq{width:30%;height:20px;margin-top:16px;}` +
  // The plot sits in the chart's box, past its 40 label column and 4 from the right edge (5.8, `.qscr`).
  `${T} .sk .qskp{height:176px;margin:8px 4px 0 40px;}` +
  // Plan: the head's name and chip, the bar, the key's four items and the action (5.9).
  `${T} .sk .pl-h .skv{width:90px;height:24px;}${T} .sk .pl-h .skch{width:72px;height:24px;border-radius:12px;}` +
  `${T} .sk .skbar{height:8px;margin-top:16px;border-radius:4px;}` +
  `${T} .sk .skkey{display:flex;flex-direction:row;flex-wrap:wrap;gap:4px 16px;margin-top:10px;}${T} .sk .skkey i{height:20px;}` +
  `${T} .sk .pl-b>i{flex:1 1 auto;height:46px;border-radius:14px;}` +
  `@media (min-width:480px){${T} .sk .skpc i:last-child{display:none;}}` +
  // From 1024 the metric's caption sits on the number's line, the plate's action, the plot and the pace take the
  // desktop sizes, and the sections block is its 266 wide, 48 tall, at the text inset, 16 under the name.
  `@media (min-width:1024px){` +
  `${T} .sk .skst{height:134px;}` +
  `${T} .sk .skf{height:228px;}` +
  `${T} .sk .qskp{height:264px;}` +
  `${T} .sk .pl-b>i{height:56px;border-radius:16px;}` +
  `${T} .sk .sks{width:266px;height:48px!important;margin:16px 0 12px!important;}` +
  `}` +
  // From 1280 the name is 40/44 and the number 56 (5.2, 5.8), and so are their blocks.
  `@media (min-width:1280px){` +
  `${T} .sk.pg>.in>i:first-child{height:44px!important;}` +
  `${T} .sk .skn{width:113px;height:56px;}` +
  `}`;
