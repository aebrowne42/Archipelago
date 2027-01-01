// Your hand: what the mouse and the keys do. It is made to be forgiving. A click counts for the closest thing that makes sense,
// and a hand that shakes a little still clicks. Squads take one order at a time: click a squad, click where it should go, done.
// Then it is let go, so the next click is free for the next squad and cannot change the order by accident.
// Whatever you want goes to game.order() as a list (see orders.js). With friends the answer takes a moment, so sounds and marks do not wait for it.
import { Script, input, time, clamp } from 'spritez';
import { isMe, world } from './world.js';
import { Herd } from './kit.js';
import { BUILDINGS } from './numbers.js';
import { model } from './models.js';
import { atSea } from './orders.js';
import { hands } from './people.js';
import { who } from './bits.js';
import * as THREE from 'three';

const GOODS = ['food', 'timber', 'pearls'];
const spot = new THREE.Matrix4();
/** Somebody at this find will not come home without a call. A click on such a sign always means: call them. */
const urgent = (find) => find?.haste === 'now' || find?.haste === 'lost';

export default class Hand extends Script {
  static props = {
    snap: 3.1,       // how far from a sign a click still counts, in letters
    shake: 10,       // pixels the mouse may move during a click. More than that drags the map
    again: 0.45,     // hold the button on a find: every so many seconds one more person goes
    shows: 1.6,      // after an order you see for so many seconds which way the squads go
  };

  start() {
    world.hand = this;
    this.picked = new Set();
    this.dots = new Herd(this.object.node, model('dot'), 480);
    this.dots.mesh.castShadow = false;
    this.onCanvas = false;
    const world3d = (e) => { this.onCanvas = e.target.tagName === 'CANVAS' && !e.target.closest('.map'); };      // the small map is a canvas too
    addEventListener('mousemove', world3d); addEventListener('mousedown', world3d);
    this.clear();
  }
  clear() { this.picked.clear(); this.stop(); this.hover = null; this.down = null; this.went = null; this.trails = []; }
  show() { this.drawn = null; }

  // ---------------------------------------------------------------- building

  choose(type) {
    const { match, me } = world, why = match.mayBuild(me, type);
    if (this.mode === type) return this.stop();
    if (why) return this.no(why);
    if (type === 'light' && match.houses(me, 'light').length) { this.build('light', match.houses(me, 'light')[0].tile); return; }
    this.mode = type;
    this.picked.clear();
    this.weigh();
    if (!this.places.size) { world.hud.say(type === 'racks' ? 'Oyster racks need a free place at the shore.' : type === 'dike' ? 'There is no shallow water next to your land.' : 'There is no room left on your land. A dike wins new land from the sea.'); this.stop(); world.sound?.play('no'); return; }
    world.sound?.play('pick');
  }
  stop() { this.mode = null; this.places = new Set(); this.gains = null; world.town?.preview(null); }

  /** Where could it be built, and what would it really change? The neighbours count too. */
  weigh() {
    const { match, me } = world, { built } = match, type = this.mode, plan = BUILDINGS[type];
    this.places = new Set(); this.gains = new Map(); this.most = 0;
    const before = match.harvest(me);
    for (let i = 0; i < match.grid.count; i++) {
      if (match.mayBuild(me, type, i)) continue;
      this.places.add(i);
      if (type === 'dike') continue;
      // As if it stood there already, only for this one question
      const kind = match.kind[i], house = { type, side: me, tile: i };
      match.house[i] = house; match.built = [...built, house];
      if (kind === 'wood') match.kind[i] = 'grass';
      const after = match.harvest(me);
      match.house[i] = null; match.built = built; match.kind[i] = kind;
      const main = plan.gives ? after[plan.gives] - before[plan.gives] : 0, lost = GOODS.find((g) => after[g] < before[g]);
      if (plan.gives) this.most = Math.max(this.most, main);
      this.gains.set(i, plan.gives ? [main, plan.gives] : lost ? [after[lost] - before[lost], lost] : [0, null]);
    }
  }

  build(type, i) {
    const { match, me, game } = world, why = match.mayBuild(me, type, i);
    if (why) return this.no(why);
    this.places.delete(i); this.gains?.delete(i);
    game.order(['build', type, i], ({ why }) => {
      if (why) this.no(why);
      if (this.mode && this.mode !== type) return;      // meanwhile you have chosen something else
      if (this.mode && !match.mayBuild(me, type)) this.weigh(); else this.stop();
      if (this.mode && !this.places.size) this.stop();
    });
  }
  /** It is not possible, and why. */
  no(why) { world.hud.say(why === 'Not enough' ? 'You do not have enough for that.' : `${why}.`); world.sound?.play('no'); }

  // ---------------------------------------------------------------- what is under the mouse?

  look() {
    const { match, me, signs, camera } = world, { grid } = match, m = input.mouse, em = world.hud.em, ground = camera.spot(m.x, m.y), tile = ground ? grid.at(ground.x, ground.z) : -1;
    if (this.mode) {
      if (!ground) return { tile: -1 };
      let best = this.places.has(tile) ? tile : -1, d = 1.9;
      if (best < 0) for (const i of this.places) { const k = Math.hypot(grid.x[i] - ground.x, grid.z[i] - ground.z); if (k < d) { d = k; best = i; } }   // the closest hex where it may stand
      return { tile: best < 0 ? tile : best, ok: best >= 0 };
    }
    let best = null, least = 1;
    // Three places count: the ground (also the one you see through the water), the surface of the sea, and the sign above it
    const near = (thing, x, y, z, room = 1) => { const ground = world.board.heightAt(x, z), top = Math.max(ground, world.sea.object.position.y); for (const at of [ground, top, top + y]) { const p = signs.place(x, at, z), d = Math.hypot(p.x - m.x, p.y - m.y) / (this.snap * em * signs.zoom * 0.62 * room); if (d < least) { least = d; best = thing; } } };
    const armed = this.picked.size > 0;      // with chosen squads most clicks are for a place, so signs do not catch them from so far away
    for (const f of match.finds) if (world.watch || match.sees(me, f)) near({ find: f, tile: f.tile }, grid.x[f.tile], 0.95, grid.z[f.tile], armed && !urgent(f) ? 0.6 : f.floats ? 1.05 : 1);
    for (const q of this.squads()) near({ squad: q, mine: true, tile: q.tile }, q.x, 1.9, q.z, armed ? 0.6 : 0.85);
    for (const q of [...(world.watch ? match.in : match.others(me)).flatMap((s) => match.sides[s].squads), ...match.crabs]) near({ squad: q, tile: q.tile }, q.x, 1.7, q.z, armed ? 1.1 : 0.85);
    if (!armed && !world.watch) for (const h of match.sites(me)) near({ tile: h.tile, house: h }, grid.x[h.tile], 1.35, grid.z[h.tile], 0.8);
    if (!armed && !world.watch) match.sides[me].coming.forEach((k, n) => near({ coming: k, tile: k.tile }, grid.x[k.tile], 2 + n * 0.75, grid.z[k.tile], 0.6));
    if (best) return best;
    if (tile < 0) return null;
    const n = match.isle[tile], home = n >= 0 && match.isles[n].home;
    return { tile, house: match.house[tile], isle: home && !match.sides[home].out ? 0 : Math.max(0, n) };      // a home can only be taken when its Hall has fallen
  }

  // ---------------------------------------------------------------- orders

  /** Your squads. When you only look on, there are none. */
  squads() { return world.watch ? [] : world.match.sides[world.me].squads; }
  chosen() { return this.squads().filter((q) => this.picked.has(q.id)); }
  /** Chooses a squad. A second click lets it go, but not a quick double click. `more`: together with the others that are chosen. */
  pick(squad, more = false) {
    const { picked } = this, now = performance.now(), twice = this.last === squad.id && now - this.pickedAt < 500, off = picked.has(squad.id) && (more || picked.size === 1) && !twice;
    if (!more) picked.clear();
    if (off) picked.delete(squad.id); else picked.add(squad.id);
    this.last = squad.id; this.pickedAt = now;
    world.sound?.play('pick');
  }
  /** Is a click here an order for the chosen squads? Nearly always. Not on your other squads, on red signs, and on what floats past. */
  aims(h) { return this.picked.size > 0 && !!h && h.tile >= 0 && !h.mine && !h.find?.floats && !urgent(h.find); }

  /** Sends somebody to a find. `failed` is called when nobody can go. */
  send(find, failed) {
    const { game, sound, party } = world;
    if (party) sound?.play('send');
    game.order(['send', find.id], ({ why }) => { if (why) { this.no(why); failed?.(); } else if (!party) sound?.play('send'); });
  }
  recall(find) { const { game, hud, sound } = world; game.order(['recall', find.id], ({ many: n }) => { if (n) { sound?.play('whistle'); hud.say(n === 1 ? 'Called home.' : `${n} people called home.`); } }); }

  /** All chosen squads go to this place, or attack what is there. Then they are let go. With Shift they stay chosen, and also when they cannot go. */
  command(h) {
    const { match, me, game, hud, sound, party } = world, ids = this.chosen().map((q) => q.id), keep = input.held('shift');
    if (!ids.length || !h || h.tile < 0) return;
    const foe = h.squad && !h.mine ? ['squad', h.squad.id] : this.theirs(h.house) ? ['house', h.tile] : null, whose = foe && (h.squad?.side ?? h.house.side);
    if (foe && match.truce(me, whose)) { hud.say(`You and ${who(match, whose)} stand together until the light goes out.`); sound?.play('no'); return; }
    const go = () => { sound?.play(foe ? 'attack' : 'march'); this.mark = { tile: h.tile, how: foe ? 'bad' : 'good', t: 0.7 }; if (!keep) this.picked.clear(); };
    if (party) go();
    game.order(['march', ids, ...(foe ?? ['tile', h.tile])], ({ why, went = [] }) => {
      if (!went.length) { this.no(why); if (party && !this.picked.size) this.picked = new Set(ids); return; }
      if (!party) go();
      const squads = this.squads().filter((q) => went.includes(q.id));
      this.went = { squads, t: this.shows };
      if (why) hud.say(`${why}.`); else if (match.phase === 'high' && squads.some((q) => q.way.some((g) => match.height[g.into] < 0))) hud.say('They go as soon as the sea is out.');
    });
  }
  /** Does this building belong to somebody else? */
  theirs(house) { return !!house?.side && !isMe(house.side); }
  /** The chosen squads stay on their island, whoever tries to lure them away. If all of them do that already, they are free again. */
  fortify() {
    const { game, hud, sound } = world, list = this.chosen(), on = !list.every((q) => q.hold), keep = input.held('shift');
    if (!list.length) { this.no('Choose a squad first'); return; }
    game.order(['hold', list.map((q) => q.id), on], ({ why, went = [] }) => {
      if (!went.length) { this.no(why); return; }
      sound?.play(on ? 'build' : 'pick'); hud.say(on ? 'Fortified: nobody lures them off the island.' : 'No longer fortified.');
      if (!keep) for (const id of went) this.picked.delete(id);
    });
  }
  /** The chosen squads leave the sea floor on the shortest way. When none is chosen, all of them do. */
  retreat() {
    const { match, game, hud, sound } = world, list = (this.picked.size ? this.chosen() : this.squads()).filter((q) => atSea(match, q));
    if (!list.length) { hud.say('No squad is on the sea floor.'); return; }
    game.order(['retreat', list.map((q) => q.id)]);
    this.went = { squads: list, t: this.shows };
    this.picked.clear();
    sound?.play('whistle'); hud.say(list.length === 1 ? 'Off the sea floor!' : `${list.length} squads leave the sea floor.`);
  }

  click(h, right) {
    const { match, me, game, hud } = world, armed = this.picked.size > 0;
    if (hud.watching) return;
    if (this.mode) { if (right) this.stop(); else if (h?.ok) this.build(this.mode, h.tile); else hud.say(h?.tile >= 0 ? `${match.mayBuild(me, this.mode, h.tile) || 'Not there'}.` : 'Not there.'); return; }
    if (!h) { this.picked.clear(); return; }                                                // next to the map: lets them go
    if (urgent(h.find)) { this.recall(h.find); return; }
    if (this.aims(h) || (right && armed && h.mine)) { this.command(h); return; }             // the right button also sends them to a place where another squad stands
    if (right) {
      if (h.find) this.recall(h.find);
      else if (h.coming || (h.house?.site && h.house.side === me)) { game.order(h.coming ? ['uncall', h.coming.id] : ['unbuild', h.tile]); hud.say('Taken back.'); }
      return;
    }
    if (h.find) this.send(h.find);
    else if (h.mine) this.pick(h.squad, input.held('shift'));
    else if (h.squad) hud.say(h.squad.side ? 'Choose one of your squads first, then click the enemy.' : 'A giant crab. It chases your people away. Soldiers can deal with it.');
  }

  // ---------------------------------------------------------------- every frame

  update(dt) {
    const { match, game, camera, hud } = world, real = Math.min(0.05, dt || 0.016);
    if (!match || game.state !== 'play' || hud.page) {
      if (['pause', 'help'].includes(hud.page) && input.pressed('escape', 'p')) hud.do('back');
      this.hover = null; this.down = null; this.show2();
      return;
    }
    for (const id of this.picked) if (!this.squads().some((q) => q.id === id)) this.picked.delete(id);
    this.hover = this.onCanvas ? this.look() : null;

    if (input.pressed('mouse')) { this.hover = this.look(); this.down = { x: input.mouse.x, y: input.mouse.y, on: this.hover, held: 0, moved: false }; }
    const { down } = this;
    if (down && input.held('mouse')) {
      if (!down.moved && Math.hypot(input.mouse.x - down.x, input.mouse.y - down.y) > this.shake) down.moved = true;
      if (down.moved) camera.drag(input.mouse.dx, input.mouse.dy);
      else if (down.on?.find && !this.mode && !this.aims(down.on) && (down.held += real) > this.again && !down.on.find.haste) { down.held = 0; down.many = true; this.send(down.on.find, () => { down.on = null; }); }
    } else if (down) { this.down = null; if (!down.moved && !down.many) this.click(down.on, false); }
    if (input.pressed('mouse-right') && this.onCanvas) this.click(this.hover ?? this.look(), true);

    this.keys();
    if (this.mark && (this.mark.t -= real) <= 0) this.mark = null;
    if (this.went && (this.went.t -= real) <= 0) this.went = null;
    this.show2();
  }

  keys() {
    const { game, hud, camera } = world, list = this.squads();
    if (world.watch) { this.watchKeys(); return; }
    for (let n = 1; n <= 8; n++) if (input.pressed(String(n)) && list[n - 1]) {
      const q = list[n - 1], again = this.lastKey === n && time.now - this.lastAt < 0.45;
      if (input.held('shift') || !this.picked.has(q.id) || this.picked.size > 1) this.pick(q, input.held('shift'));      // a key always chooses. Only a click lets go again
      this.lastKey = n; this.lastAt = time.now;
      if (again) camera.look(q.x, q.z);
    }
    if (input.pressed('q')) { this.picked = new Set(list.map((q) => q.id)); world.sound?.play('pick'); }
    if (input.pressed('r')) this.retreat();
    if (input.pressed('f')) this.fortify();
    if (input.pressed('b')) game.order(['bell']);
    if (input.pressed('enter')) game.letOut();
    if (input.pressed('space')) { const a = hud.lastAlarm; if (a) camera.look(a.x, a.z, Math.min(camera.goal.far, 30)); }
    if (input.pressed('h')) camera.home();
    if (input.pressed('m')) camera.all();
    if (input.pressed('u', 'backspace')) game.order(['undo']);
    if (input.pressed('l')) hud.do('lore');
    if (input.pressed('escape')) { if (this.mode) this.stop(); else if (hud.drawer) hud.drawer = false; else if (this.picked.size) this.picked.clear(); else hud.open('pause'); }
    if (input.pressed('p')) hud.open('pause');
  }
  /** When you only look on: 1 to 3 go to an island, Q and E make the time slower or faster. */
  watchKeys() {
    const { game, hud, camera } = world;
    for (const n of [1, 2, 3]) if (input.pressed(String(n))) hud.do(`see:${n}`);
    if (input.pressed('q')) game.hurry(-1);
    if (input.pressed('e')) game.hurry(1);
    if (input.pressed('space')) { const a = hud.lastAlarm; if (a) camera.look(a.x, a.z, Math.min(camera.goal.far, 30)); }
    if (input.pressed('h', 'm')) camera.all();
    if (input.pressed('escape', 'p')) hud.open('pause');
  }

  /** Lights up hexes, and draws the ways that people and squads take, or would take. */
  show2() {
    const { match, me, board, town, sea } = world;
    if (!match || !board?.hexes) return;
    const h = this.hover, { grid } = match, lit = new Map();
    if (this.mode) for (const i of this.places) lit.set(i, ['good', 0.5]);
    if (h && h.tile >= 0) lit.set(h.tile, this.mode ? [h.ok ? 'point' : 'bad', 1] : (h.squad && !h.mine && !world.watch) || (this.theirs(h.house) && this.picked.size) ? ['bad', 0.9] : ['point', h.find || h.mine || this.picked.size ? 0.7 : 0.28]);
    if (this.mark) lit.set(this.mark.tile, [this.mark.how, clamp(this.mark.t * 2, 0, 1)]);
    for (const id of this.picked) { const q = this.squads().find((k) => k.id === id); if (q && !lit.has(q.tile)) lit.set(q.tile, ['point', 0.45]); }
    const now = JSON.stringify([...lit]);
    if (now !== this.drawn) { this.drawn = now; board.hexes.dark(); for (const [i, [how, strength]] of lit) board.hexes.light(i, how, strength); }
    if (this.mode) town.preview(this.mode, h?.tile ?? -1, h?.ok);

    // The ways: of the first chosen squad or the closest free person to the place under the mouse, and of squads that are already going (just after an order, or under the mouse)
    this.trails = [];
    if (h && h.tile >= 0 && !this.mode && world.game.state === 'play') {
      const all = this.chosen(), [q] = all, s = this.aims(h) ? { from: q, reach: match.spread(me, q.tile, { ...match.slowest(all), people: false }) } : h.find && !world.watch && !urgent(h.find) ? this.walker(h.find) : null;
      if (s && s.reach.at[h.tile] < Infinity) { h.at = s.reach.at[h.tile]; let i = h.tile; const way = [[grid.x[i], grid.z[i]]]; while (s.reach.before[i] >= 0) { const n = s.reach.before[i]; way.push([(grid.x[i] + grid.x[n]) / 2, (grid.z[i] + grid.z[n]) / 2]); i = n; } way.push([s.from.x, s.from.z]); this.trails.push(way.reverse()); }
      else if (s) h.at = Infinity;
    }
    const over = world.hud.over ?? '', going = new Set([...(this.went?.squads ?? []), ...this.squads().filter((q) => h?.squad === q || over === `squad:${q.id}`), ...(world.watch && h?.squad ? [h.squad] : [])]);
    for (const q of going) if (q.way.length) this.trails.push([[q.x, q.z], ...q.way.map((g) => [g.x + (q.ox ?? 0), g.z + (q.oz ?? 0)])]);
    this.dots.begin();
    const flow = (performance.now() * 0.0011) % 0.55;
    for (const trail of this.trails) {
      let rest = 0.55 - flow;
      for (let k = 1; k < trail.length; k++) {
        const [ax, az] = trail[k - 1], [bx, bz] = trail[k], far = Math.hypot(bx - ax, bz - az);
        for (; rest < far; rest += 0.55) { const x = ax + (bx - ax) * rest / far, z = az + (bz - az) * rest / far; spot.makeTranslation(x, Math.max(board.heightAt(x, z), sea.object.position.y) + 0.07, z); this.dots.put(spot, 0); }
        rest -= far;
      }
    }
    this.dots.end();
  }
  /** Who would go there? */
  walker(find) {
    const { match, me } = world, [who] = hands(match, me, find, 1);
    return who ? { from: who, reach: find.floats ? match.sail(me, who.tile, find.tile) : match.spread(me, who.tile) } : null;
  }
}
