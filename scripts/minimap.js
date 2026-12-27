// The small map in the corner: whose land is whose, what has fallen dry, and who is where. A click goes there,
// and with chosen squads a right click sends them there.
import { aside, world } from './world.js';
import { folk } from './bits.js';

const SIZE = 264, dpr = SIZE / 2;                                                  // the picture is so many pixels wide
export const MAP = `<div class="map panel" data-tip="map"><canvas width="${SIZE}" height="${SIZE}"></canvas></div>`;
const scale = (grid) => (dpr - 7) / grid.reach;                                    // pixels for one metre

/** The mouse on the small map. */
export function mapHands(hud) {
  const el = hud.root.querySelector('.map canvas'), place = (e) => { const r = el.getBoundingClientRect(), k = scale(world.match.grid); return aside(((e.clientX - r.left) / r.width * SIZE - dpr) / k, ((e.clientY - r.top) / r.height * SIZE - dpr) / k); };
  const go = (e) => { if (e.buttons & 1 && world.game.state === 'play') world.camera.look(...place(e)); };
  el.addEventListener('pointerdown', (e) => {
    const { hand, match } = world;
    if (e.button === 2 && hand.picked.size) hand.command({ tile: match.grid.at(...place(e)) }); else if (e.button === 0) { el.setPointerCapture(e.pointerId); go(e); }
  });
  el.addEventListener('pointermove', go);
}

/** Draws it, about seven times a second. */
export function drawMap(hud) {
  const now = performance.now();
  if (Math.abs(now - (hud.mapAt ?? -999)) < 140) return;
  hud.mapAt = now;
  const m = hud.match, { grid } = m, k = scale(grid), c = (hud.mapPen ??= hud.root.querySelector('.map canvas').getContext('2d')), spot = (x, z) => { const [a, b] = aside(x, z, true); return [dpr + a * k, dpr + b * k]; }, { level } = m;      // turned, so that your island is at the bottom
  c.clearRect(0, 0, SIZE, SIZE);
  for (let i = 0; i < grid.count; i++) {
    const deep = level - m.height[i], [x, y] = spot(grid.x[i], grid.z[i]), land = m.height[i] >= 0;
    c.fillStyle = m.kind[i] === 'rock' ? '#7b8488' : land ? folk(m, m.owner[i]).ink : deep <= 0.08 ? '#a58a58' : deep < 0.9 ? '#2f8fa0' : deep < 2 ? '#1f6f88' : '#155369';
    c.fillRect(x - 0.9 * k, y - 0.78 * k, 1.8 * k, 1.56 * k);
  }
  const dot = (x, z, r, fill, line, wide = 1.6) => { c.beginPath(); c.arc(...spot(x, z), r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = wide; c.strokeStyle = line; c.stroke(); };
  for (const s of m.in) { const h = m.halls[s], [x, y] = spot(grid.x[h], grid.z[h]); c.fillStyle = folk(m, s).color; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 6, y + 5); c.lineTo(x - 6, y - 1); c.lineTo(x, y - 7); c.lineTo(x + 6, y - 1); c.lineTo(x + 6, y + 5); c.closePath(); c.fill(); c.stroke(); }
  for (const h of m.built) if (h.type === 'light' && h.stage === 3) dot(grid.x[h.tile], grid.z[h.tile], 5 + Math.sin(now * 0.006) * 1.5, '#ffe27a', '#7a4a0c');
  for (const s of [...m.in].reverse()) for (const q of m.sides[s].squads) dot(q.x, q.z, 3.6, folk(m, s).color, s === world.me ? '#fff' : '#10252e');
  // Rings where something bad happens
  hud.pings = (hud.pings ?? []).filter((p) => now - p.at < 2800 && now >= p.at);
  for (const p of hud.pings) { const t = ((now - p.at) % 900) / 900; c.beginPath(); c.arc(...spot(p.x, p.z), 4 + t * 15, 0, 7); c.lineWidth = 2.5; c.strokeStyle = `rgba(255,70,45,${1 - t})`; c.stroke(); }
  // What you see on the big picture right now
  c.beginPath();
  for (const [x, y] of [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]]) { const { origin: o, direction: d } = world.camera.ray(x, y), t = d.y < -0.05 ? -o.y / d.y : 150; c.lineTo(...spot(o.x + d.x * t, o.z + d.z * t)); }
  c.closePath(); c.lineWidth = 1.6; c.strokeStyle = '#ffffffd0'; c.stroke();
}
