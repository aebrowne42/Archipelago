// All sounds and the music. At high tide a calm piece plays. At low tide there are drums in three layers:
// the first from the beginning, the second once the sea turns, the third when it gets close or when there is fighting.
import { Script, audio, clamp, time } from 'spritez';
import { isMe, world } from './world.js';

const FILES = ['arrow', 'attack', 'bell', 'build', 'claim', 'clash', 'crumble', 'buoy', 'ebb', 'fall', 'flood', 'goods', 'gull', 'hammer', 'horn', 'learned', 'lost', 'march', 'no', 'pick', 'send', 'shine', 'ship', 'splash', 'turn', 'undo', 'warn', 'welcome', 'whistle', 'won'];
const LOOPS = ['sea', 'calm', 'low1', 'low2', 'low3'], path = (name) => `assets/sounds/${name}.wav`;
const AGAIN = { hammer: 0.3, clash: 0.09, arrow: 0.07, goods: 0.1, fall: 0.12, crumble: 0.3, horn: 5, warn: 1.2, splash: 0.4 };   // seconds until the same sound may come again

export default class Sound extends Script {
  static props = { calm: 0.5, drums: 0.42, sea: 0.3, gulls: 22 };   // how loud, and about every how many seconds a gull cries

  start() {
    world.sound = this;
    audio.prepare([...FILES, ...LOOPS].map(path));
    this.last = {};
    this.loops = {};
    for (const n of ['sea', 'calm']) this.loop(n);
    this.nextGull = 6;
    this.then = performance.now();
  }
  loop(name) { this.loops[name]?.sound.stop(); this.loops[name] = { sound: audio.play(path(name), { loop: true, volume: 0 }), now: 0 }; }
  get options() { return world.hud?.options ?? { music: 0.6, sounds: 0.8 }; }
  volume() {}   // the sliders work at once: update() looks at them all the time

  /** Plays a sound. With a place (x, z) it is softer the farther away it is from what you look at. */
  play(name, { volume = 1, pitch = 1, x, z } = {}) {
    const now = performance.now() / 1000;
    if (now - (this.last[name] ?? -9) < (AGAIN[name] ?? 0.05)) return;
    if (x !== undefined && world.camera) { const { now: c } = world.camera; volume *= clamp(1.3 - Math.hypot(x - c.x, z - c.z) / (c.far * 0.85), 0.12, 1); }
    this.last[name] = now;
    audio.play(path(name), { volume: volume * this.options.sounds, pitch });
  }

  /** Do you see it? When two others fight each other far away, the drums stay calm. */
  near({ x, z }) { const { now } = world.camera, { grid, halls } = world.match; return Math.hypot(x - now.x, z - now.z) < now.far * 0.6 || Math.hypot(x - grid.x[halls[world.me]], z - grid.z[halls[world.me]]) < 9; }

  on(e) {
    if (world.game.state === 'title') return;
    const me = isMe(e.side), { match } = world, at = e.tile !== undefined ? { x: match.grid.x[e.tile], z: match.grid.z[e.tile] } : { x: e.x, z: e.z }, any = () => 0.92 + Math.random() * 0.16;
    if (e.type === 'low') { for (const n of ['low1', 'low2', 'low3']) this.loop(n); this.play('ebb', { volume: 0.9 }); }   // together, so that they stay in step
    if (e.type === 'high' && match.tide > 1) this.play('flood', { volume: 0.9 });
    if (e.type === 'turn') this.play('turn', { volume: 0.8 });
    // The buoy out there begins to ring when the sea grows restless: once, and later twice
    if (e.type === 'omen') { this.play('buoy', { volume: 0.8 }); if (e.n) this.after(0.75, () => this.play('buoy', { volume: 0.8 })); }
    if (e.type === 'ship') this.after(match.tide > 1 ? 2.4 : 0, () => { if (world.match === match && match.phase === 'high' && match.offers.length) this.play('ship', { volume: 0.7 }); });
    if (e.type === 'site' && me) this.play('hammer', at);
    if (e.type === 'built' && me) { this.play('build', at); if (e.what === 'dike') this.play('splash'); }
    if (e.type === 'back' && me) this.play('undo');
    if (e.type === 'took' && me) this.play('welcome', { pitch: 0.85 });
    if (e.type === 'lit') this.play(me || world.watch ? 'shine' : 'horn', { volume: 0.9 });
    if (e.type === 'learned' && me) this.play('learned');
    if (e.type === 'welcome' && me) this.play('welcome');
    if (e.type === 'mustered' && me) this.play('march');
    if (e.type === 'moon') this.play('learned', { pitch: 0.7, volume: me ? 1 : 0.5 });
    if (e.type === 'bell' && e.on) this.play('bell', { volume: me ? 0.9 : 0.25, pitch: me ? 1 : 0.8 });
    if (e.type === 'brought' && me) this.play('goods', { ...at, pitch: e.good === 'pearls' ? 1.25 : any() });
    if (e.type === 'swept') this.play('splash', { ...at, volume: me ? 1 : 0.5 });
    if (e.type === 'fell' || e.type === 'slain') this.play('fall', { ...at, pitch: any() });
    if (e.type === 'broken' && me) this.play('horn', { pitch: 0.8 });
    if (e.type === 'ruined' || e.type === 'dimmed') this.play('crumble', at);
    if (e.type === 'fallen') { this.play('crumble', { pitch: 0.7 }); this.after(0.5, () => this.play(isMe(e.by) ? 'claim' : 'horn', { pitch: 0.8 })); }
    if (e.type === 'dimmed' && (me || isMe(e.by))) this.play(me ? 'lost' : 'claim', { volume: 0.8 });
    if (e.type === 'clash') { this.play('clash', { ...at, volume: 0.6, pitch: any() }); if (this.near(at)) this.fight = 2.5; }
    if (e.type === 'claimed') { if (me) this.play('claim'); else if (isMe(e.from)) this.play('horn', { pitch: 0.75 }); }
    if (e.type === 'over') this.play(me || world.watch ? 'won' : 'lost');
  }

  update() {
    const real = Math.min(0.1, (performance.now() - this.then) / 1000), { match, game, hud } = world, { music, sounds } = this.options;
    this.then = performance.now();
    if (!match) return;
    for (const a of match.arrows) if (!a.heard) { a.heard = true; if (game.state !== 'title') this.play('arrow', { x: a.x, z: a.z, volume: 0.7, pitch: 0.9 + Math.random() * 0.2 }); }
    this.fight = Math.max(0, (this.fight ?? 0) - real);
    // Whoever builds, hammers
    if (game.state === 'play' && time.scale && (this.knock = (this.knock ?? 0) - real) < 0) { this.knock = 0.35 + Math.random() * 0.5; const at = match.sides[world.me].people.filter((p) => p.state === 'build' && !p.way.length), p = at[Math.floor(Math.random() * at.length)]; if (p) this.play('hammer', { x: p.x, z: p.z, volume: 0.4, pitch: 0.85 + Math.random() * 0.35 }); }
    const low = match.phase === 'low' && game.state === 'play', t = match.clock / match.sea.seconds, quiet = hud?.page && game.state === 'play' ? 0.35 : 1, war = Math.min(1, this.fight);
    const goal = {
      sea: this.sea * sounds * (0.6 + (low ? Math.abs(t - 0.5) : 0.5)),
      calm: game.state === 'end' || low ? 0 : this.calm * music * quiet,
      low1: low ? this.drums * music * quiet : 0,
      low2: low ? this.drums * music * quiet * Math.max(t > 0.5 ? 1 : 0, war) : 0,
      low3: low ? this.drums * music * quiet * Math.max(t > 0.76 ? 1 : 0, war * 0.6) : 0,
    };
    for (const [n, l] of Object.entries(this.loops)) { l.now += (goal[n] - l.now) * Math.min(1, real * (goal[n] > l.now ? 1.1 : 1.8)); if (Math.abs(l.sound.volume - l.now) > 0.001) l.sound.volume = l.now; }
    if ((this.nextGull -= real) < 0) { this.nextGull = this.gulls * (0.5 + Math.random()); if (this.fight <= 0) this.play('gull', { volume: 0.25 + Math.random() * 0.35, pitch: 0.88 + Math.random() * 0.25 }); }
  }
}
