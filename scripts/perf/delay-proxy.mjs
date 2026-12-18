// A delaying proxy in front of the local API, so a page that waits on the API (the server render of Today, the
// roster's list) takes as long as it would across a real network. Dev tool, this machine only.
// Usage: node scripts/perf/delay-proxy.mjs <listenPort> <apiPort> [delayMs]
//   Put the web build's API_ORIGIN on <listenPort>. Every /v1 request waits `delayMs` (default 0) before it is
//   forwarded. A test changes it while running: POST http://127.0.0.1:<listenPort>/__delay?ms=1500
import { createServer, request } from 'node:http';

const [listenPort, apiPort, initial = '0'] = process.argv.slice(2).map(Number);
if (!listenPort || !apiPort)
  throw new Error('usage: delay-proxy.mjs <listenPort> <apiPort> [delayMs]');
let delayMs = initial;

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (url.pathname === '/__delay' && req.method === 'POST') {
    const ms = Number(url.searchParams.get('ms'));
    if (!Number.isFinite(ms) || ms < 0) {
      res.writeHead(400).end('ms must be a number of milliseconds, 0 or more');
      return;
    }
    delayMs = ms;
    res.writeHead(204).end();
    return;
  }
  setTimeout(() => {
    const up = request(
      { host: '127.0.0.1', port: apiPort, method: req.method, path: req.url, headers: req.headers },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      },
    );
    up.on('error', (error) => {
      console.error('delay-proxy: API unreachable', error.message);
      res.writeHead(502).end('the API did not answer');
    });
    req.pipe(up);
  }, delayMs);
}).listen(listenPort, '127.0.0.1', () => console.log(`delay-proxy :${listenPort} -> :${apiPort}`));
