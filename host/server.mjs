// Everything that comes in from outside arrives here first: browsers that want the game, and browsers that want to play (these get an open line, see wire.mjs).
// Only what pack.mjs has got ready is ever given away. No name of a file on this computer is taken from outside.
import http from 'node:http';
import { packGame } from './pack.mjs';
import { hangUp, openWire } from './wire.mjs';
import { Lobby } from './lobby.mjs';

const BEATS = 30;      // times a second the host tells everybody how far the time may go
const CROWD = 40;      // connections from one house at the same time
const PIECE = 256 * 1024;
const local = (address = '') => /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/.test(address);

/** Gives away a file piece by piece. So everybody can see that a slow line is busy, and only one that is stuck is cut off. */
function pour(res, body, at = 0) {
  while (at < body.length && !res.destroyed) { const more = res.write(body.subarray(at, at + PIECE)); at += PIECE; if (!more) { res.once('drain', () => pour(res, body, at)); return; } }
  res.end();
}

/**
 * Starts the host. `on`: only for this address of the computer, for tests. `links(port)`: where friends find it. `stuck`: milliseconds. Whoever asks for something and then takes
 * nothing for so long is sent away. Gives back { port, lobby, stop }.
 */
export async function startServer({ port, on, links = () => ({}), say = () => {}, seed, game, stuck = 120000 } = {}) {
  const { build, page, files } = game ?? await packGame(), lobby = new Lobby({ build, say, seed });
  const server = http.createServer({ maxHeaderSize: 8192, headersTimeout: 10000, requestTimeout: 20000, keepAliveTimeout: 8000, connectionsCheckingInterval: 3000 });
  server.maxConnections = 150; server.timeout = stuck;

  // No house can take up all the room, so that friends always get in. A browser needs up to seven connections
  const crowd = new Map();
  server.on('connection', (socket) => {
    const house = lobby.guard.house(socket.remoteAddress ?? ''), many = (crowd.get(house) ?? 0) + 1;
    crowd.set(house, many);
    socket.once('close', () => { const left = crowd.get(house) - 1; if (left) crowd.set(house, left); else crowd.delete(house); });
    if (many > CROWD) socket.destroy();
  });

  /** Does this come from the computer of the host itself? The address says where from, and the name says that no other page or tunnel has only passed it on. */
  const isHost = (req) => local(req.socket.remoteAddress) && new RegExp(`^(localhost|127\\.0\\.0\\.1|\\[::1\\]):${server.address().port}$`).test(req.headers.host ?? '');

  server.on('request', (req, res) => {
    const { host = '' } = req.headers, [at] = req.url.split('?');
    if (!/^[\w.:[\]-]{1,120}$/.test(host)) { res.writeHead(400).end(); return; }
    const answer = (status, body = '', more = {}) => {
      res.writeHead(status, { 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', ...more });
      if (req.method === 'HEAD') res.end(); else pour(res, typeof body === 'string' ? Buffer.from(body) : body);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return answer(405);
    if (at === '/hi') return answer(200, JSON.stringify({ host: isHost(req), open: lobby.open }), { 'Content-Type': 'application/json' });
    const it = at === '/' ? page : files.get(at);
    if (!it) return answer(404);
    const small = it.small && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    answer(200, small ? it.small : it.body, {
      'Content-Type': it.type, ...(small && { 'Content-Encoding': 'gzip' }), ...(it.small && { Vary: 'Accept-Encoding' }),
      // The name of a file changes with what is in it. So a browser never has to ask for the same one twice
      ...(at !== '/' && { 'Cache-Control': 'public, max-age=31536000, immutable' }),
      ...(at === '/' && { 'Content-Security-Policy': `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob: ws://${host} wss://${host}; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'` }),
    });
  });

  server.on('upgrade', (req, socket) => {
    const { host = '', origin = '' } = req.headers;
    // Only our own page may open a line. Another page in the same browser could otherwise speak for you
    if (req.url !== '/play' || !host || ![`http://${host}`, `https://${host}`].includes(origin)) return hangUp(socket, '403 Forbidden');
    const from = req.socket.remoteAddress ?? '', wire = openWire(req, socket);
    if (wire) lobby.welcome(wire, { host: isHost(req), from });
  });
  server.on('clientError', (e, socket) => { if (socket.writable) hangUp(socket, '400 Bad Request'); else socket.destroy(); });

  await new Promise((done, fail) => { server.once('error', fail); server.listen(port, on, () => { server.off('error', fail); server.on('error', () => {}); done(); }); });
  lobby.links = links(server.address().port);
  const beats = setInterval(() => lobby.beat(), 1000 / BEATS);
  return { port: server.address().port, lobby, build, stop: () => { clearInterval(beats); lobby.close(); server.close(); server.closeAllConnections(); } };
}
