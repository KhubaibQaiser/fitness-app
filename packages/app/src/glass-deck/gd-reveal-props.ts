export type GdPasswordRevealProps = {
  /** Called on a press; the field switches the input between password and text and puts focus back in it. */
  onToggle: () => void;
  shown: boolean;
};
