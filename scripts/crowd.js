// Everybody who moves: people, soldiers, crabs, arrows. Every body is put together from a trunk, two legs and an arm,
// and all trunks (all legs, all arms) are drawn at once. That way two hundred of them cost next to nothing.
import * as THREE from 'three';
import { Script, clamp } from 'spritez';
import { turned, world } from './world.js';
import { Herd } from './kit.js';
import { model } from './models.js';
import { FINDS, TROOPS } from './numbers.js';

const body = new THREE.Matrix4(), part = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), at = new THREE.Vector3(), size = new THREE.Vector3();
const compose = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => m.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), size.setScalar(s));
const TRUNK = { spears: 'spearman', bows: 'bowman', stilts: 'stilter' }, ARM = { spears: 'armspear', bows: 'armbow', stilts: 'armstilt' };
const BIG = 1.12;       // a little larger than life, or you would not see them from above

export default class Crowd extends Script {
  start() {
    world.crowd = this;
    this.herds = {};
    const max = { folk: 80, boat: 45, oar: 90, spearman: 160, bowman: 160, stilter: 160, leg: 700, stilt: 320, armspear: 160, armbow: 160, armstilt: 160, loadfood: 60, loadtimber: 60, loadpearls: 60, crab: 12, crableg: 80, crabclaw: 24, arrow: 240, pole: 30, cloth: 30, ...Object.fromEntries(Object.keys(FINDS).map((k) => [k, FINDS[k].floats ? 40 : 16])) };
    for (const [name, many] of Object.entries(max)) this.herds[name] = new Herd(this.object.node, model(name), many);
    this.herds.arrow.mesh.castShadow = false;
    this.fallen = [];
    this.looks = new WeakMap();     // what only the picture has to know about somebody: how far they walked, which way they look
    this.time = 0;
  }
  show() { this.fallen = []; this.looks = new WeakMap(); this.finds = new Map(); }

  look(who) { let l = this.looks.get(who); if (!l) this.looks.set(who, l = { x: who.x, z: who.z, step: Math.random() * 6, face: who.face, pace: 0, swing: 0, lag: Math.random() }); return l; }

  /** One body. pace 0 stands, 1 walks. `lean` bends it forward, `arm` lifts the arm. */
  figure(kind, x, y, z, face, side, { step = 0, pace = 0, lean = 0, arm = 0, flash = 0, roll = 0, load = '', full = false, grow = 1 } = {}) {
    const h = this.herds, tall = kind === 'stilts', hip = tall ? 0.62 : 0.17, swing = Math.sin(step) * (tall ? 0.42 : 0.62) * pace, s = BIG * grow;
    compose(body, x, y + (roll ? 0.05 : 0), z, roll, face, 0, s);
    const put = (name, px, py, pz, rx = 0, rz = 0, big = 1) => { compose(part, px, py, pz, rx, 0, rz, big); h[name].put(out.multiplyMatrices(body, part), side, flash); };
    const up = hip + Math.abs(Math.cos(step)) * 0.022 * pace;
    put(TRUNK[kind] ?? 'folk', 0, up, 0, lean, Math.sin(step) * 0.05 * pace);
    put(tall ? 'stilt' : 'leg', -0.045, up, 0, swing); put(tall ? 'stilt' : 'leg', 0.045, up, 0, -swing);
    if (ARM[kind]) put(ARM[kind], kind === 'bows' ? -0.09 : 0.105, up + 0.14, 0.02, lean + arm);
    if (load) put(`load${load}`, 0, up, 0, lean, 0, full ? 1.45 : 1);      // a basket filled to the brim
  }

  /** Somebody in a boat: it rocks, the oars turn, and drops fly. */
  rower(p, l, side, y, t, dt) {
    const h = this.herds, busy = p.state === 'work', pull = Math.sin(t * 4.2 + l.lag * 6), go = clamp(l.pace, 0, 1), up = y + Math.sin(t * 1.9 + l.lag * 6) * 0.018 + 0.02;
    const boat = compose(new THREE.Matrix4(), p.x, up, p.z, Math.sin(t * 1.6 + l.lag * 9) * 0.03, l.face, Math.sin(t * 2.1 + l.lag * 5) * 0.05, 1.25);
    h.boat.put(boat, side);
    for (const s of [-1, 1]) { compose(part, s * 0.2, 0.05, 0.02, 0, (s > 0 ? 0 : Math.PI) + s * pull * 0.55 * go, s * 0.12 * Math.cos(t * 4.2 + l.lag * 6) * go); h.oar.put(out.multiplyMatrices(boat, part), side); }
    this.figure('folk', p.x, up - 0.1, p.z, l.face, side, { lean: busy ? 0.7 + Math.sin(t * 6) * 0.25 : pull * 0.22 * go, load: p.load?.good ?? '', full: p.load?.full });
    if (Math.random() < dt * (busy ? 5 : go * 4)) world.puffs?.add('spray', p.x + (Math.random() - 0.5) * 0.7, y, p.z + (Math.random() - 0.5) * 0.7, 1, 0.1, 0.8);
    if (go > 0.3 && Math.random() < dt * 11) world.puffs?.add('wake', p.x, y + 0.01, p.z, 1, 0.14);
  }

  on(ev) {
    const y = ev.x !== undefined ? world.board.heightAt(ev.x, ev.z) : 0, { puffs } = world;
    if (ev.type === 'fell' || ev.type === 'slain') { this.fallen.push({ kind: ev.kind ?? 'folk', side: ev.side, x: ev.x, z: ev.z, face: ev.face ?? Math.random() * 6, t: 0 }); puffs?.add('dust', ev.x, y + 0.1, ev.z, 3, 0.2, 0.7); }
    if (ev.type === 'swept') { this.fallen.push({ kind: ev.kind ?? 'folk', side: ev.side, x: ev.x, z: ev.z, face: ev.face ?? 0, t: 0, sea: true }); puffs?.add('spray', ev.x, world.sea.object.position.y, ev.z, 9, 0.25); puffs?.add('foam', ev.x, world.sea.object.position.y + 0.03, ev.z, 5, 0.3); }
    if (ev.type === 'clash') puffs?.add('spark', ev.x, y + 0.4, ev.z, 1, 0.12);
    if (ev.type === 'brought') puffs?.add(ev.good === 'pearls' ? 'glint' : 'joy', ev.x, y + 0.6, ev.z, 5, 0.15);
    if (ev.type === 'claimed') { const { grid } = world.match, t = world.match.isles[ev.isle].middle; puffs?.add('joy', grid.x[t], 1.4, grid.z[t], 24, 0.5, 1.5); }
  }

  update(dt) {
    const { match } = world;
    if (!match || !world.board) return;
    const { board, sea } = world, ground = (x, z) => board.heightAt(x, z), t = this.time += dt, low = match.phase === 'low', h = this.herds, { grid } = match;
    for (const n in h) h[n].begin();

    // Walks, and turns softly into the direction it looks
    const move = (who, stride) => {
      const l = this.look(who), far = Math.hypot(who.x - l.x, who.z - l.z), pace = clamp(far / Math.max(dt, 1e-3) / 0.7, 0, 1);
      l.pace += (pace - l.pace) * Math.min(1, dt * 12);
      l.step += far * stride;
      let d = (who.face - l.face) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      l.face += d * Math.min(1, dt * 11);
      l.x = who.x; l.z = who.z;
      return l;
    };

    for (const s of match.in) for (const p of match.sides[s].people) {
      if (p.inside) continue;
      const l = move(p, 9), surface = sea.object.position.y;
      if (p.boat && ground(p.x, p.z) < surface - 0.06) { this.rower(p, l, s, surface, t, dt); continue; }
      const y = ground(p.x, p.z), work = p.state === 'work' || (p.state === 'build' && !p.way.length), wet = low && surface - y > 0.05;
      this.figure('folk', p.x, y, p.z, l.face, s, { step: l.step, pace: l.pace, lean: work ? 0.75 + Math.sin(t * 7 + l.lag * 9) * 0.35 : p.load ? 0.12 : p.scared > 0 ? 0.25 : 0, flash: p.hit > 0 ? 0.7 : 0, load: p.load?.good ?? '', full: p.load?.full });
      if (p.hit > 0) p.hit -= dt;
      if (wet && l.pace > 0.4 && Math.random() < dt * 5) world.puffs?.add('spray', p.x, sea.object.position.y, p.z, 1, 0.1, 0.7);
    }

    for (const s of match.in) for (const squad of match.sides[s].squads) {
      const plan = TROOPS[squad.kind];
      for (const m of squad.men) {
        const l = move(m, squad.kind === 'stilts' ? 4.6 : 8.4), y = ground(m.x, m.z);
        if (m.swing > 0) m.swing -= dt;
        const hit = clamp((m.swing ?? 0) / 0.35, 0, 1), blow = Math.sin(hit * Math.PI);
        this.figure(squad.kind, m.x, y, m.z, l.face, s, { step: l.step, pace: l.pace, lean: blow * (plan.reach > 2 ? -0.1 : 0.32), arm: squad.kind === 'bows' ? (hit ? -0.25 : 0.55) : blow * 1.15, flash: m.hit > 0 ? 0.75 : 0 });
        if (low && l.pace > 0.5 && sea.object.position.y - y > 0.05 && Math.random() < dt * 3) world.puffs?.add('spray', m.x, sea.object.position.y, m.z, 1, 0.1, 0.7);
      }
      // The banner in the middle
      const l = this.look(squad); l.x += (squad.x - l.x) * Math.min(1, dt * 7); l.z += (squad.z - l.z) * Math.min(1, dt * 7);
      const y = ground(l.x, l.z) + (squad.kind === 'stilts' ? 0.35 : 0);
      h.pole.put(compose(body, l.x, y, l.z, 0, turned(), Math.sin(t * 1.4 + squad.id) * 0.02), s);
      for (const [k, c] of [[0, 0]]) { compose(part, 0.02, 1.26 + k, c, Math.sin(t * 2.6 + squad.id) * 0.16, Math.sin(t * 1.9 + squad.id * 2) * 0.22, 0); h.cloth.put(out.multiplyMatrices(body, part), s, squad.alert > 2.8 ? 0.4 : 0); }
    }

    for (const c of match.crabs) for (const m of c.men) {
      const l = move(m, 7), y = ground(m.x, m.z), snap = clamp((m.swing ?? 0) / 0.35, 0, 1);
      if (m.swing > 0) m.swing -= dt;
      compose(body, m.x, y + Math.sin(t * 2 + l.lag * 6) * 0.015, m.z, 0, l.face, Math.sin(l.step * 2) * 0.05 * l.pace, 1.15);
      h.crab.put(body, 0, m.hit > 0 ? 0.6 : 0);
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) - 1, w = Math.sin(l.step * 2 + i * 2.1) * l.pace; compose(part, s * 0.24, 0.2 + Math.max(0, w) * 0.06, k * 0.17 - 0.04, 0, (s > 0 ? 0 : Math.PI) + k * -0.35 * s + w * 0.35, 0); h.crableg.put(out.multiplyMatrices(body, part), 0); }
      for (const s of [-1, 1]) { compose(part, s * 0.26, 0.24, 0.16, -0.35 - Math.sin(snap * 3.14) * 0.6 + Math.sin(t * 1.7 + s) * 0.08, s > 0 ? 0.1 : -0.1, 0); out.multiplyMatrices(body, part); if (s < 0) out.multiply(part.makeScale(-1, 1, 1)); h.crabclaw.put(out, 0, m.hit > 0 ? 0.6 : 0); }
    }

    for (const a of match.arrows) {
      const k = clamp(a.t / a.time, 0, 1), y0 = ground(a.x, a.z) + (a.high ?? 0.42), y1 = ground(a.tx, a.tz) + 0.3, far = Math.hypot(a.tx - a.x, a.tz - a.z), arc = far * 0.16, y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * arc, rise = (y1 - y0 + Math.cos(k * Math.PI) * Math.PI * arc) / Math.max(far, 0.1);
      h.arrow.put(compose(body, a.x + (a.tx - a.x) * k, y, a.z + (a.tz - a.z) * k, -Math.atan(rise), Math.atan2(a.tx - a.x, a.tz - a.z), 0, 1.25), a.side);
    }

    // Whoever fell lies there for a while. Whom the sea took drifts away.
    this.fallen = this.fallen.filter((f) => (f.t += dt) < (f.sea ? 4.5 : 6));
    for (const f of this.fallen) {
      if (f.kind === 'crab') { compose(body, f.x, ground(f.x, f.z) + 0.3 - Math.max(0, f.t - 4) * 0.4, f.z, 0, f.face, Math.min(1, f.t * 3) * 3.1, 1.15); h.crab.put(body, 0); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) - 1; compose(part, s * 0.24, 0.2, k * 0.17 - 0.04, 0, (s > 0 ? 0 : Math.PI) + k * -0.35 * s, Math.sin(f.t * 9 + i) * 0.3 * Math.max(0, 1 - f.t)); h.crableg.put(out.multiplyMatrices(body, part), 0); } continue; }
      if (f.sea) { const y = Math.max(ground(f.x, f.z), sea.object.position.y - 0.3) - Math.max(0, f.t - 2.6) * 0.25; this.figure(f.kind, f.x + f.t * 0.12, y + Math.sin(f.t * 5) * 0.05, f.z, f.face + Math.sin(f.t * 2), f.side, { arm: -2.4 + Math.sin(f.t * 12) * 0.4, roll: 0.3 * Math.sin(f.t * 3) }); if (Math.random() < dt * 4 && f.t < 3) world.puffs?.add('spray', f.x + f.t * 0.12, sea.object.position.y, f.z, 1, 0.15); }
      else this.figure(f.kind, f.x, ground(f.x, f.z) - Math.max(0, f.t - 4.4) * 0.12, f.z, f.face, f.side, { roll: -1.5 * Math.min(1, f.t * 3.6) ** 2, arm: 0.6 });
    }

    // What the sea laid out. It gets smaller with every load that is carried away.
    for (const f of match.finds) {
      const x = grid.x[f.tile], z = grid.z[f.tile], known = this.finds?.get(f.id) ?? { size: 0 }, goal = 0.72 + 0.38 * f.left / FINDS[f.kind].loads;
      known.size += (goal - known.size) * Math.min(1, dt * 5);
      this.finds?.set(f.id, known);
      if (f.floats) {          // rocks on the waves
        const y = sea.object.position.y + Math.sin(t * 1.7 + f.id) * 0.03, a = f.id * 2.3;
        h[f.kind].put(compose(body, x + Math.sin(t * 0.4 + a) * 0.12, y, z + Math.cos(t * 0.33 + a) * 0.12, Math.sin(t * 1.3 + a) * 0.07, a + Math.sin(t * 0.3 + a) * 0.4, Math.cos(t * 1.5 + a) * 0.07, known.size * 1.35));
        if (Math.random() < dt * (f.kind === 'shoal' ? 5 : 0.8)) world.puffs?.add(f.kind === 'crate' ? 'glint' : 'spray', x, y + 0.02, z, f.kind === 'shoal' ? 3 : 1, 0.45, 0.8);
        continue;
      }
      h[f.kind].put(compose(body, x, ground(x, z) - 0.02, z, 0, (f.id * 1.7) % 6.28 * (f.kind === 'chest' || f.kind === 'clam' ? 0.1 : 1) + turned(), 0, known.size * (f.kind === 'wreck' ? 1.25 : 1.1)));
      if (FINDS[f.kind].gives === 'pearls' && Math.random() < dt * 0.9 && ground(x, z) > sea.object.position.y - 0.4) world.puffs?.add('glint', x, Math.max(sea.object.position.y, ground(x, z)) + 0.3, z, 1, 0.3);
    }
    for (const n in h) h[n].end();
  }
}
