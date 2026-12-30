// WCAG 2.2 relative luminance and contrast, for the token tests.

export const channels = (hex: string): [number, number, number] => {
  if (!/^#[0-9A-F]{6}$/i.test(hex)) throw new Error(`Not a #RRGGBB colour: ${hex}`);
  const channelAt = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
  return [channelAt(1), channelAt(3), channelAt(5)];
};

export const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = channels(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};
