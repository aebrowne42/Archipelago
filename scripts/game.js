// The heart of the game: starts a match, lets the time run, saves, and tells everybody what has happened.
// It knows two kinds of matches. Alone, the time runs here and your orders are done at once. With friends, party.js is told by the host how far
// the time may run, and your orders are done as soon as they come back from there.
import { Script, clamp, save, scene, time } from 'spritez';
import { world } from './world.js';
import { Match } from './match.js';
import { Rival } from './rival.js';
import { BEAT, Round } from './round.js';
import { obey } from './orders.js';
import { meet } from './bits.js';
import { dress } from './paint.js';
import { PACE, RIVALS } from './numbers.js';
import './party.js';

const VIEWS = ['board', 'town', 'crowd', 'ship', 'puffs', 'signs', 'hand', 'hud', 'sound'];
const SPEEDS = [0, 1, 2, 4, 8];      // when you only look on, the time can run faster
const VERSION = 3;           // of the saved game. What an older version of the rules has saved is not opened any more

export default class Game extends Script {
  static props = {
    tides: 1,          // how long the tides take, high and low. 1.5: half as much time again
    stores: 1,         // what everybody begins with. 2: twice as much food, timber and pearls
    yourHarvest: 1,    // what your own land gives. 1.3 makes the game easier, 0.8 harder
  };                   // (all the other numbers are in numbers.js)

  start() {
    world.game = this;
    scene.find('Note')?.destroy();   // it only explains the empty scene in the editor
    this.state = 'title';
    this.behind();
  }

  /** The match behind the title: the computer plays all three. They get full stores and short tides, so that there is something to see at once. */
  behind() {
    const m = new Match({ seed: 2, rivals: ['gentle', 'fair'], longer: 0.6, you: 0 });
    for (const s of m.in) Object.assign(m.sides[s].stock, { food: 120, timber: 190, pearls: 20 });
    this.play(m, ['fierce', ...m.rivals], (round) => {
      while (!m.over && (m.tide < 2 || m.phase === 'high' || m.clock < 15)) round.step(0.1);
      m.longer = 1.4; m.forget(); m.events.length = 0;    // from now on it takes its time
    });
  }

  /** `minds`: who thinks for whom. With three names the computer also plays your side. `before`: what happens before anybody sees it. */
  play(match, minds, before) {
    const round = new Round(match, minds.map((name, i) => new Rival(match, i + 4 - minds.length, name)));
    before?.(round);
    this.show(round);
  }
  /** From now on everybody shows this match, and `me` is the side you play. `watch`: you play none, and only look on. */
  show(round, me = 1, watch = false) {
    const match = this.match = world.match = round.match;
    this.round = round;
    world.me = me; world.watch = watch;
    this.greet();
    for (const v of VIEWS) { world[v]?.clear?.(); world[v]?.show?.(match); }
  }
  /** Names and colours. Again, when somebody else plays one of the islands. */
  greet() { meet(this.match); dress(world.folk); }
  get minds() { return this.round.minds; }
  set minds(list) { this.round.minds = list; }
  /** What you have done in this match. */
  get stats() { return this.match.sides[world.me].tally; }

  begin(rivals, seed = Math.floor(Math.random() * 1e6)) {
    const { longer, waits } = PACE[world.hud?.options.pace] ?? PACE.lively, m = new Match({ seed, rivals, longer: longer * this.tides, waits });
    for (const { stock } of m.sides.slice(1)) for (const good in stock) stock[good] = Math.round(stock[good] * this.stores);
    m.sides[1].skill.harvest = this.yourHarvest;
    this.state = 'play';
    this.play(m, rivals);
    this.enter();
  }
  /**
   * You only look on while the computer plays all three islands. Every step is equally long, whatever the speed, so the same number and the same three always give
   * the same match: replay.mjs in the workshop can play it again and write down what happened. That is why `stores` does not count here.
   */
  watch(names = Object.keys(RIVALS).sort(() => Math.random() - 0.5), seed = Math.floor(Math.random() * 1e6)) {
    const longer = (PACE[world.hud?.options.pace] ?? PACE.lively).longer * this.tides;
    this.state = 'play'; this.speed = 1; this.owed = 0;
    this.seen = { seed, names, longer };
    this.show(Round.begin({ seed, longer, seats: names.map((k) => ({ who: k, mind: k })) }), 1, true);
    this.enter();
  }
  /** One step faster (1) or slower (-1). */
  hurry(way) { this.speed = SPEEDS[clamp(SPEEDS.indexOf(this.speed) + way, 0, SPEEDS.length - 1)]; world.sound?.play('pick'); }
  /** Lets the time run while you look on. If the computer cannot keep up, it goes as fast as it can. */
  run(dt) {
    const begun = performance.now();
    this.owed = Math.min(this.owed + dt * this.speed, 0.5);
    for (; this.owed >= BEAT && !this.match.over && performance.now() - begun < 14; this.owed -= BEAT) this.round.step(BEAT);
  }
  /** A match with friends begins, or you come back to one. `again`: you have been in it all the time, so the camera stays where it is. */
  join(round, me, again) { this.state = 'play'; this.show(round, me); if (!again) this.enter(); }
  enter() {
    const { match } = this, low = match.phase === 'low', again = low || match.tide > 1;
    world.hud.open(''); world.camera.all(true);
    if (world.watch) { world.hud.herald('Archipelago', 'Three neighbours, one sea. You only look on.'); return; }
    world.camera.home();
    world.hud.herald(again ? `Tide ${match.tide}` : 'Archipelago', low ? 'The sea is out.' : again ? 'High tide. Nobody can reach you now.' : 'This is your island. Build!');
  }

  /**
   * What you want to do, as a list from orders.js. Alone it is done at once. With friends the host hears of it first, and then every computer does it at the same moment.
   * `then` gets the answer: { why }, and '' means that it was possible.
   */
  order(list, then) {
    if (this.state !== 'play' || world.watch) return;
    if (world.party) { world.party.order(list, then); return; }
    const answer = obey(this.match, world.me, list);
    then?.(answer);
  }

  // ---- saving. Only at high tide: that is where you go on later. A match with friends is kept by the host
  saved() { const s = save.get('match', null); return s?.version === VERSION ? s : null; }
  goOn() {
    const s = this.saved();
    if (!s) return;
    try { const m = Match.unpack(s.data); m.rest = Math.max(m.rest, 15); Object.assign(m.sides[1].tally, s.stats); this.state = 'play'; this.play(m, m.rivals); this.enter(); }      // nobody is thrown right into a low tide
    catch (e) { console.warn('The saved game could not be opened', e.message); save.set('match', null); world.hud.open('title'); }
  }
  write() {
    if (this.state !== 'play' || world.party || world.watch || this.match.phase !== 'high') return;
    this.sinceSaved = 0;
    save.set('match', { version: VERSION, tide: this.match.tide, rivals: this.match.rivals, data: this.match.pack() });
  }
  title(page = 'title') { this.write(); this.state = 'title'; time.scale = 1; this.behind(); world.hud.open(page); }

  /** The sea falls by itself. This is for everybody who does not want to wait that long. With friends, all of them have to agree. */
  letOut() { if (this.state === 'play' && !world.watch && this.match.phase === 'high' && !world.hud.page) { this.write(); this.order(['fall']); } }

  update(dt) {
    const { match } = this;
    if (!match) return;
    if (world.party?.playing) world.party.run(); else if (world.watch) this.run(dt); else this.round.step(dt);
    if (match.over && this.state === 'title') { this.behind(); return; }
    for (const e of match.events.splice(0)) {
      if (e.type === 'fallen') this.lastFallen = e.side;
      if (e.type === 'led') this.greet();
      for (const v of ['town', 'crowd', 'hud', 'sound']) world[v]?.on?.(e);
      if (e.type === 'high') this.write();
      if (e.type === 'over' && this.state === 'play') this.finish(e);
    }
    if ((this.sinceSaved = (this.sinceSaved ?? 0) + dt) > 8) this.write();
    // Before it falls, the sea grows restless. And when it comes back, it is wild
    const t = match.clock / match.sea.seconds, restless = match.waits || match.rest > 20 ? 0 : 0.5 - match.rest / 50;
    world.sea?.set(this.level ?? match.level, match.phase === 'high' ? restless : t > 0.55 ? Math.min(1, (t - 0.55) * 2.4) * 0.8 : 0);
  }

  finish(e) {
    this.state = 'end';
    const { match } = this, at = match.halls[e.how === 'conquest' ? this.lastFallen ?? e.side : e.side];      // where it was decided
    if (!world.party && !world.watch) {
      save.set('match', null);
      if (e.side === world.me) { const won = save.get('won', {}); for (const k of match.rivals) won[k] = (won[k] ?? 0) + 1; save.set('won', won); }
    }
    world.camera.look(match.grid.x[at], match.grid.z[at], 18);
    this.after(3.2, () => { if (this.state === 'end' && this.match === match) world.hud.open('end'); });
  }
}
