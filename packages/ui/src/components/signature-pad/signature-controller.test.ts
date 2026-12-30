import { describe, expect, it, vi } from 'vitest';
import { createSignatureController, type CanvasLike } from './signature-controller';
import type { SignatureLook, Stroke } from './signature-strokes';

/** A canvas that records what was drawn, standing in for the browser's. */
const fakeCanvas = (png = 'data:image/png;base64,QUJD') => {
  const calls: string[] = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: 'butt' as CanvasLineCap,
    lineJoin: 'miter' as CanvasLineJoin,
    setTransform: () => undefined,
    clearRect: () => calls.push('clear'),
    fillRect: () => calls.push('fill'),
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    quadraticCurveTo: () => calls.push('curve'),
    stroke: () => calls.push('stroke'),
  };
  const canvas: CanvasLike = {
    clientWidth: 300,
    clientHeight: 200,
    width: 0,
    height: 0,
    getContext: () => ctx,
    toDataURL: () => png,
  };
  return { canvas, calls, ctx };
};

const setup = (more: { strokes?: Stroke[]; look?: SignatureLook } = {}) => {
  const screen = fakeCanvas();
  const paper = fakeCanvas('data:image/png;base64,UE5H');
  const onChange = vi.fn();
  const onSigned = vi.fn();
  const pad = createSignatureController({
    canvas: () => screen.canvas,
    makeCanvas: () => paper.canvas,
    ink: () => '#F3F6FA',
    ratio: () => 2,
    onChange,
    onSigned,
    ...more,
  });
  return { pad, screen, paper, onChange, onSigned };
};

describe('web signature pad drawing (F5b, review B10 and non-blocking 6)', () => {
  it('does nothing when Clear is pressed on an empty pad', () => {
    const { pad, onChange, onSigned } = setup();
    pad.clear();
    expect(onChange).not.toHaveBeenCalled();
    expect(onSigned).not.toHaveBeenCalled();
  });

  it('draws a tap as a dot at once, then reports the PNG and "signed"', () => {
    const { pad, screen, paper, onChange, onSigned } = setup();
    pad.down({ x: 10, y: 10 });
    expect(screen.calls).toContain('stroke');
    pad.up();
    expect(onSigned).toHaveBeenCalledWith(true);
    expect(onChange).toHaveBeenCalledWith('UE5H');
    // The stored PNG is dark ink on white, whatever the theme's ink on screen.
    expect(paper.ctx.fillStyle).toBe('#ffffff');
    expect(paper.ctx.strokeStyle).toBe('#111111');
    expect(screen.ctx.strokeStyle).toBe('#F3F6FA');
    expect(screen.canvas.width).toBe(600);
  });

  it('clears a signed pad once, reporting no signature', () => {
    const { pad, onChange, onSigned } = setup();
    pad.down({ x: 1, y: 1 });
    pad.move({ x: 5, y: 5 });
    pad.up();
    pad.clear();
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(onSigned).toHaveBeenLastCalledWith(false);
    onChange.mockClear();
    pad.clear();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('smooths the strokes on screen when asked, and never in the stored PNG', () => {
    const look = { inkVar: '--gd-ink', width: 2.2, isSmooth: true };
    const { pad, screen, paper } = setup({ look });
    pad.down({ x: 1, y: 1 });
    pad.move({ x: 5, y: 5 });
    pad.move({ x: 9, y: 2 });
    pad.up();
    expect(screen.calls).toContain('curve');
    expect(screen.ctx.lineWidth).toBe(2.2);
    expect(paper.calls).not.toContain('curve');
    expect(paper.ctx.lineWidth).toBe(2.5);
  });

  it('draws strokes its owner kept, so a pad that comes back still shows the signature', () => {
    const strokes: Stroke[] = [];
    const first = setup({ strokes });
    first.pad.down({ x: 1, y: 1 });
    first.pad.up();
    const back = setup({ strokes });
    back.pad.paint();
    expect(back.screen.calls).toContain('stroke');
    back.pad.clear();
    expect(strokes).toEqual([]);
    expect(back.onChange).toHaveBeenLastCalledWith(null);
  });

  it('ignores moves and ends without a press', () => {
    const { pad, onChange } = setup();
    pad.move({ x: 1, y: 1 });
    pad.up();
    expect(onChange).not.toHaveBeenCalled();
  });
});
