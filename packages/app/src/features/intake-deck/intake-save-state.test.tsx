import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { IntakeSaveState } from './intake-save-state';

const words = (state: Parameters<typeof IntakeSaveState>[0]['state']) =>
  renderToStaticMarkup(<IntakeSaveState state={state} onRetry={() => undefined} />);

describe("the draft's save state (design 5.2)", () => {
  it('says where the save stands, in one status region that is there before the first save', () => {
    expect(words('none')).toBe('<p class="savec" role="status"></p>');
    expect(words('saving').replace(/<[^>]*>/g, '')).toBe('Saving the draft…');
    expect(words('saved').replace(/<[^>]*>/g, '')).toBe('Draft Saved');
  });

  it('a failed save is visible and has a Try again', () => {
    const h = words('failed');
    expect(h).toContain('Not saved');
    expect(h).toContain('<button type="button">Try again</button>');
  });
});
