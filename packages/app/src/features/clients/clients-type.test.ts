import { expect, it, vi } from 'vitest';
import { gdFontFace } from '@gymos/ui';
import { clientsText } from './clients-type';

vi.mock('@gymos/ui', () => ({ gdFontFace: vi.fn() }));

const font = vi.mocked(gdFontFace);

it.each(['400', '500'])('keeps the web font face and weight %s', (fontWeight) => {
  font.mockReturnValueOnce({ fontFamily: 'Onest, system-ui', fontWeight });
  const weight = fontWeight === '400' ? 400 : 500;
  expect(clientsText(13, weight)).toStrictEqual({
    fontFamily: 'Onest, system-ui',
    fontWeight,
    fontSize: 13,
    lineHeight: 20,
  });
  expect(font).toHaveBeenLastCalledWith('ui', weight);
});

it('keeps the native static face without applying a font weight', () => {
  font.mockReturnValueOnce({ fontFamily: 'Onest_500Medium', fontWeight: undefined });
  expect(clientsText(14, 500)).toStrictEqual({
    fontFamily: 'Onest_500Medium',
    fontWeight: undefined,
    fontSize: 14,
    lineHeight: 20,
  });
  expect(font).toHaveBeenLastCalledWith('ui', 500);
});
