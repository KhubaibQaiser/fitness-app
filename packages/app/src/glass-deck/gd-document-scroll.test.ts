import { describe, expect, it } from 'vitest';
import {
  gdDocumentLayoutEvent,
  gdDocumentScrollEvent,
  gdDocumentScrollTo,
  gdDocumentView,
} from './gd-document-scroll';

const view = {
  scrollX: 0,
  scrollY: 640,
  innerWidth: 390,
  innerHeight: 844,
  scrollWidth: 390,
  scrollHeight: 2400,
};

describe('the document as the scroller (ADR-0025)', () => {
  it('reads the window and its scrolling element, and fails on a page without one', () => {
    const page = (scrollingElement: object | null) =>
      ({
        scrollX: 0,
        scrollY: 640,
        innerWidth: 390,
        innerHeight: 844,
        document: { scrollingElement },
      }) as unknown as Window;
    expect(gdDocumentView(page({ scrollWidth: 390, scrollHeight: 2400 }))).toEqual(view);
    expect(() => gdDocumentView(page(null))).toThrow(/no scrolling element/);
  });

  it("hands onScroll React Native's event shape: offset, content size, viewport", () => {
    expect(gdDocumentScrollEvent(view, 7)).toEqual({
      nativeEvent: {
        contentOffset: { x: 0, y: 640 },
        contentSize: { width: 390, height: 2400 },
        layoutMeasurement: { width: 390, height: 844 },
      },
      timeStamp: 7,
    });
  });

  it('reports the viewport as the layout', () => {
    expect(gdDocumentLayoutEvent(view, 1).nativeEvent.layout).toEqual({
      x: 0,
      y: 0,
      width: 390,
      height: 844,
    });
  });

  it('maps scrollTo to the window: animated by default, instant when asked', () => {
    expect(gdDocumentScrollTo({ y: 120 })).toEqual({ top: 120, behavior: 'smooth' });
    expect(gdDocumentScrollTo({ y: 0, animated: false })).toEqual({ top: 0, behavior: 'instant' });
    expect(gdDocumentScrollTo()).toEqual({ top: 0, behavior: 'smooth' });
  });
});
