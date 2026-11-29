/** The text last shown, and how many changes the reduced-motion wash has marked (0: none yet). */
export type WashState = { text: string; count: number };

/**
 * The wash marks a change of the shown value, nothing else: not a mount, a re-render with the same
 * value, hydration, or a switch into reduced motion. `washes` is true when the change happens under
 * reduced motion with `animate` on.
 */
export const nextWash = (state: WashState, text: string, washes: boolean): WashState =>
  text === state.text ? state : { text, count: state.count + (washes ? 1 : 0) };
