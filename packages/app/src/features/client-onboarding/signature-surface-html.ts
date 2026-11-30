/** Only plain colour literals go into the page, since they are written into its CSS and script. */
const COLOUR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i;

const checked = (name: string, value: string): string => {
  if (!COLOUR.test(value)) throw new Error(`Signature surface: ${name} "${value}" is not a colour`);
  return value;
};

/**
 * The phone pad's WebView page. On screen it draws in the kit's theme (the field background and
 * `fg.primary` ink), so dark mode gets a dark pad. The PNG it reports keeps today's contract: the same
 * strokes redrawn in dark ink on white, so a signature reads on paper and in the hub whatever the theme.
 */
export const signatureHtml = (colours: { paper: string; ink: string }): string => {
  const paper = checked('paper', colours.paper);
  const ink = checked('ink', colours.ink);
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>
  html, body { margin: 0; padding: 0; background: ${paper}; overflow: hidden; }
  canvas { display: block; width: 100%; height: 100vh; touch-action: none; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const strokes = [];
  let drawing = false;
  const draw = (target, colour) => {
    target.strokeStyle = colour;
    target.lineWidth = 2.5;
    target.lineCap = 'round';
    target.lineJoin = 'round';
    for (const stroke of strokes) {
      target.beginPath();
      target.moveTo(stroke[0].x, stroke[0].y);
      for (const p of stroke.length > 1 ? stroke : [stroke[0]]) target.lineTo(p.x, p.y);
      target.stroke();
    }
  };
  const paint = () => {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor((canvas.clientWidth || 320) * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = '${paper}';
    ctx.fillRect(0, 0, canvas.clientWidth || 320, window.innerHeight);
    draw(ctx, '${ink}');
  };
  paint();
  window.addEventListener('resize', paint);
  const point = (e) => {
    const t = e.touches && e.touches[0] ? e.touches[0] : e;
    const rect = canvas.getBoundingClientRect();
    return { x: t.clientX - rect.left, y: t.clientY - rect.top };
  };
  const emit = () => {
    const out = document.createElement('canvas');
    out.width = canvas.clientWidth || 320;
    out.height = window.innerHeight;
    const octx = out.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, out.width, out.height);
    draw(octx, '#111111');
    const base64 = out.toDataURL('image/png').split(',')[1] || '';
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'stroke', base64 }));
  };
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    drawing = true;
    strokes.push([point(e)]);
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    if (!drawing) return;
    e.preventDefault();
    strokes[strokes.length - 1].push(point(e));
    paint();
  }, { passive: false });
  canvas.addEventListener('touchend', () => {
    if (!drawing) return;
    drawing = false;
    emit();
  });
</script>
</body>
</html>`;
};
