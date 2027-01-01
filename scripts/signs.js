// Signs that float above the world: finds, squads, health, numbers. They are web page pieces that follow a place in the world.
import * as THREE from 'three';
import { Script, clamp } from 'spritez';
import { isMe, world } from './world.js';
import { icon } from './icons.js';
import { ALONE, CLAIM, FINDS, PEOPLE, TROOPS } from './numbers.js';
import { callBy, crewOf, doneAt, fetched, leaveBy, partyOf, waters } from './people.js';
import { folk } from './bits.js';

const v = new THREE.Vector3(), both = new THREE.Matrix4(), inverse = new THREE.Matrix4();

export default class Signs extends Script {
  static props = {
    soon: 15,     // seconds before the last call: the sign turns yellow
    now: 8,       // and red, for soldiers. The sign of a find turns red as soon as somebody there will not come home without you
    full: 48,     // seen from farther away than this, signs get smaller, or they would cover each other
    least: 0.7,   // but never smaller than this part of their size
  };

  start() { world.signs = this; this.zoom = 1; this.list = new Map(); this.reach = null; this.rest = 0; }
  show() { for (const s of this.list.values()) s.el.remove(); this.list.clear(); this.reach = null; }

  /** Where a place in the world is on the screen, in pixels. */
  place(x, y, z) { v.set(x, y, z).applyMatrix4(both); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  aim() { const { lens } = world.camera; lens.updateWorldMatrix(true, false); both.multiplyMatrices(lens.projectionMatrix, inverse.copy(lens.matrixWorld).invert()); }

  /** Puts a sign up, or moves it. `kind` is its style, `inside` what it shows. */
  sign(id, kind, inside, x, y, z) {
    let s = this.list.get(id);
    if (!s) { const el = document.createElement('div'); world.hud.signs.append(el); this.list.set(id, s = { el, kind: '', inside: null, at: '' }); }
    s.used = this.time;
    if (s.kind !== kind) s.el.className = s.kind = kind;
    if (s.inside !== inside) { s.el.innerHTML = inside; s.inside = inside; }
    const p = this.place(x, y, z), at = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    if (s.at !== at) s.el.style.transform = s.at = at;
    return s;
  }

  /** A number that rises and fades away. */
  rise(x, y, z, html) {
    const el = document.createElement('div'), p = this.place(x, y, z);
    el.className = 'rise'; el.innerHTML = `<span>${html}</span>`; el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    world.hud.signs.append(el);
    el.firstChild.addEventListener('animationend', () => el.remove());
  }

  /** How urgent is it to leave a place? '', 'soon', 'now' or 'lost'. */
  haste(last) { const left = last - world.match.clock; return world.match.phase !== 'low' ? '' : left < 0 ? 'lost' : left < this.now ? 'now' : left < this.soon ? 'soon' : ''; }

  lateUpdate(dt) {
    const { match, me, hand, hud, board, game } = world;
    if (!match || !hud?.signs || !world.camera) return;
    this.time = (this.time ?? 0) + 1;
    this.aim();
    if (game.state === 'title') { if (this.list.size) this.show(); return; }
    const zoom = Math.round(clamp(this.full / world.camera.now.far, this.least, 1) * 50) / 50;
    if (zoom !== this.zoom) hud.signs.style.setProperty('--z', this.zoom = zoom);
    const { grid } = match, low = match.phase === 'low', sea = world.sea.object.position.y, over = hand?.hover, high = (x, z) => Math.max(board.heightAt(x, z), sea);

    // Which finds can still be fetched? Worked out twice a second.
    if (!this.reach || (this.rest -= dt || 0.016) <= 0) {
      this.rest = 0.5;
      const from = match.spread(me, match.halls[me]), back = match.lastCalls(me, { speed: PEOPLE.speed * PEOPLE.loaded });
      this.reach = new Set(match.finds.filter((f) => f.floats || doneAt(match, f, from.at[f.tile]) < back[f.tile]).map((f) => f.id));
    }
    for (const f of match.finds) {
      if (!world.watch && !match.sees(me, f)) { f.haste = ''; f.asks = false; continue; }
      const x = grid.x[f.tile], z = grid.z[f.tile], plan = FINDS[f.kind], party = world.watch ? match.in.flatMap((s) => partyOf(match, s, f.id)) : partyOf(match, me, f.id), out = party.filter((p) => p.state !== 'back').length;
      let kind = f.floats ? 'find float' : low ? 'find' : 'find under';       // at high tide, what lies on the sea floor is only something to plan with
      const call = low && callBy(match, me, f);
      f.haste = world.watch || !low || !out || f.floats ? '' : call ? (call < match.clock ? 'lost' : 'now') : party.some((p) => !p.self) && leaveBy(match, me, f) - match.clock < this.soon ? 'soon' : '';
      if (party.length) kind += ' busy'; else if (!world.watch && !this.reach.has(f.id)) kind += ' far';
      // What they fetch by themselves gets a small, quiet sign. What waits for your click asks for it
      f.asks = !party.length && !ALONE.goods.includes(plan.gives) && this.reach.has(f.id) && (f.floats || (low && !match.sides[me].bell)) && waters(match, me, f.tile) && !hud.watching;
      if (f.asks) kind += ' asks'; else if (!f.haste && fetched(match, me, f)) kind += ' own';
      if (f.haste) kind += ` ${f.haste}`;
      if (over?.find === f) kind += ' over';
      this.sign(`f${f.id}`, kind, `<div class="in"><i></i>${icon(f.haste === 'now' || f.haste === 'lost' ? 'wave' : plan.gives)}</div><u>${'•'.repeat(Math.min(f.left, 6))}</u>${party.length ? `<b>${party.length}</b>` : ''}`, x, high(x, z) + 0.95, z);
    }

    for (const s of match.in) match.sides[s].squads.forEach((q, n) => {
      const plan = TROOPS[q.kind], hp = q.men.reduce((a, m) => a + m.hp, 0) / plan.hp / match.squadSize(s);
      q.haste = isMe(s) && low && match.height[q.tile] < 0 ? this.haste(match.lastCalls(me, { speed: plan.speed, wade: plan.wade, people: false })[q.tile]) : '';
      const kind = `squad${!isMe(s) ? ` foe s${s}${match.truce(me, s) ? ' friend' : ''}` : ''}${hand?.picked.has(q.id) ? ' sel' : ''}${over?.squad === q ? ' over' : ''}${q.haste === 'now' || q.haste === 'lost' ? ' wet' : ''}`;
      this.sign(`q${q.id}`, kind, `<div class="in">${isMe(s) ? `<b>${n + 1}</b>` : ''}${q.hold ? icon('shield') : ''}${icon(q.kind)}<s style="--hp:${Math.round(hp * 20) * 5}%"></s></div>`, q.x, high(q.x, q.z) + (q.kind === 'stilts' ? 2.05 : 1.72), q.z);
    });
    // Where your squads are going: a flag with their numbers. They are not chosen any more, but you still see who has an order
    const flags = new Map();
    if (!world.watch) match.sides[me].squads.forEach((q, n) => { if (q.way.length && !q.goal?.squad && !q.home) { const i = q.goal?.house ?? q.post; flags.set(i, [...(flags.get(i) ?? []), n + 1]); } });
    for (const [i, list] of flags) this.sign(`g${i}`, 'flag', `<span>${icon('banner')}${list.join(' ')}</span>`, grid.x[i], high(grid.x[i], grid.z[i]) + 0.15, grid.z[i]);
    for (const c of match.crabs) if (match.level - match.height[c.tile] < 1.2) this.sign(`c${c.id}`, `squad crab${over?.squad === c ? ' over' : ''}`, `<div class="in">${icon('crab')}<s style="--hp:${Math.round(c.men[0].hp / TROOPS.crab.hp * 20) * 5}%"></s></div>`, c.men[0].x, high(c.men[0].x, c.men[0].z) + 1.1, c.men[0].z);

    // What is being built, and who is on the way: a ring that fills up
    const ring = (id, kind, what, i, share, up) => { const x = grid.x[i], z = grid.z[i], s = this.sign(id, `job ${kind}`, `<i></i>${icon(what)}`, x, high(x, z) + up, z); s.el.style.setProperty('--p', `${Math.round(share * 100)}%`); };
    const shown = world.watch ? match.in : [me];      // when you only look on, you see what everybody is up to
    for (const h of shown.flatMap((s) => match.sites(s))) ring(`s${h.tile}`, crewOf(match, h).length ? '' : 'wait', 'hammer', h.tile, 1 - h.site.left / h.site.work, h.stage ? 2.6 : 1.35);
    for (const s of shown) match.sides[s].coming.forEach((k, n) => ring(`k${k.id}`, k.held ? 'held' : 'soon', k.what === 'folk' ? 'person' : k.what, k.tile, 1 - k.left / k.all, 2 + n * 0.75));

    // Buildings that are hurt
    const several = match.shining.length > 1;       // two lighthouses shine: now it matters how much damage each of them has
    for (const h of match.built) if (h.side && ((h.hp < h.max - 1 && !h.site && (h.sore > 0 || low || over?.house === h)) || (several && h.type === 'light'))) { const x = grid.x[h.tile], z = grid.z[h.tile]; const s = this.sign(`h${h.tile}`, 'health', '', x, high(x, z) + (h.type === 'tower' || h.type === 'light' ? 2.3 : 1.5), z); s.el.style.setProperty('--hp', `${h.hp / h.max * 100}%`); s.el.style.setProperty('--c', folk(match, h.side).ink); }
    // Islands that somebody is about to take
    match.isles.forEach((isle, n) => { if (isle.hold > 0) { const x = grid.x[isle.middle], z = grid.z[isle.middle], s = this.sign(`i${n}`, 'claim', `<i></i>${icon('banner')}`, x, 1.9, z); s.el.style.setProperty('--p', `${isle.hold / CLAIM * 100}%`); s.el.style.setProperty('--c', folk(match, isle.by).ink); } });
    // While you are about to build: what every place would give
    if (hand?.gains) for (const [i, [gain, good]] of hand.gains) if (good) this.sign(`y${i}`, `yield${gain === hand.most ? ' best' : ''}`, `<span>${gain > 0 ? '+' : ''}${gain}${icon(good)}</span>`, grid.x[i], high(grid.x[i], grid.z[i]) + 0.25, grid.z[i]);

    for (const [id, s] of this.list) if (s.used !== this.time) { s.el.remove(); this.list.delete(id); }
  }
}
