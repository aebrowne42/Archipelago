// Everything on the screen: goods, messages, hints, and the pages (title, pause, how to play). It only shows things and passes clicks on.
// The rules are in match.js. The other parts of the screen: gauge.js (the sea at the top), foes.js (your neighbours), minimap.js (the small map),
// bar.js (the lower part), tips.js (the window at the mouse), news.js (all messages), lobby.js (everything about playing with friends).
import { Script, ui, input, time, save, clamp } from 'spritez';
import { world } from './world.js';
import { STYLE } from './style.js';
import { icon } from './icons.js';
import { HINTS } from './hints.js';
import { page } from './pages.js';
import { barParts, drawBar } from './bar.js';
import { GAUGE, drawGauge } from './gauge.js';
import { aboutPlace, aboutThing } from './tips.js';
import { drawFoes } from './foes.js';
import { MAP, drawMap, mapHands } from './minimap.js';
import { news } from './news.js';
import { GOODS, Who, folk, picture } from './bits.js';
import { FINDS, RIVALS } from './numbers.js';
import { waters, yours } from './people.js';
import { drawParty, lobbyVerbs } from './lobby.js';

// The browser needs a moment when it draws a new kind of thing for the first time. So one of each is drawn at the title, too faint to see.
const WARM = `<div class="warm">${['find', 'find busy', 'find soon', 'find now', 'find lost', 'find far', 'find over', 'find float', 'find own', 'find asks'].map((c) => `<div class="${c}"><div class="in"><i></i>${icon('wave')}</div><u>••</u><b>1</b></div>`).join('')}
  ${['', ' foe s1', ' foe s2', ' foe s3', ' foe s2 friend', ' crab', ' sel', ' over', ' wet'].map((c) => `<div class="squad${c}"><div class="in"><b>1</b>${icon('spears')}<s style="--hp:50%"></s></div></div>`).join('')}<div class="health" style="--hp:50%;--c:#fff"></div>
  ${[10, 60].map((p) => `<div class="claim" style="--p:${p}%;--c:#ff8a4c"><i></i>${icon('banner')}</div><div class="job wait" style="--p:${p}%"><i></i>${icon('hammer')}</div>`).join('')}<div class="yield best"><span>+1</span></div><div class="rise"><span>+1 ${icon('food')}</span></div>
  <div class="banner show bad"><h1>Tide</h1><p>Sea</p></div><div class="omen show bad"><span>${icon('wave')} Sea</span></div><div class="clock panel late"></div><div class="ship panel"><button class="offer"><b>A</b></button></div></div>`;

export default class Hud extends Script {
  start() {
    world.hud = this;
    this.root = ui.html('tides', `${STYLE}<div class="tides">
      <div class="signs"></div>
      <div class="play">
        <div class="stores panel">${GOODS.map((g) => `<div data-tip="${g}" class="${g}">${icon(g)}<b></b><em></em></div>`).join('')}<div class="line"></div><div data-tip="people" class="hands">${icon('person')}<b></b><em></em></div><div data-tip="squads" class="army">${icon('banner')}<b></b><em></em></div></div>
        <div class="clock panel" data-tip="clock"><div class="row"><span class="moonsign"></span><div class="name"><h2></h2><em></em></div>${GAUGE}<div class="time"></div></div><div class="next"></div></div><div class="omen"></div>
        <div class="corner"><div class="foes panel"></div><button data-do="help" data-tip="help">${icon('book')}</button><button data-do="pause" data-tip="pause">${icon('pause')}</button></div>
        <div class="news"></div><div class="banner"><h1></h1><p></p></div><div class="hint hidden"></div>${MAP}${barParts()}
        <div class="speeds panel"><em>You only look on</em>${[0, 1, 2, 4, 8].map((n) => `<button data-do="speed:${n}" data-tip="speed:${n}">${n ? `${n}×` : icon('pause')}</button>`).join('')}</div>
      </div>
      <div class="page"></div><div class="party"></div><div class="tip panel hidden"></div>${WARM}</div>`, { at: 'screen' }).querySelector('.tides');
    const q = (s) => this.root.querySelector(s);
    this.el = Object.fromEntries(['play', 'stores', 'clock', 'omen', 'news', 'ship', 'banner', 'hint', 'fighters', 'lessons', 'bar', 'tip', 'page', 'foes', 'party', 'speeds'].map((n) => [n, q(`.${n}`)]));
    this.signs = q('.signs');
    this.kept = new WeakMap();
    this.items = [];
    this.warned = new Set();
    this.page = '';
    this.seen = new Set(save.get('hints', []));
    this.options = { music: 0.6, sounds: 0.8, hints: true, clock: false, pace: 'lively', ...save.get('options', {}) };
    // One listener for all buttons: it reads what they do from data-do. Pressing counts, not letting go: that is quicker and never misses
    this.root.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-do]'); if (b && e.button === 0) { e.preventDefault(); this.do(b.dataset.do, e); } });
    this.root.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && e.detail === 0) this.do(b.dataset.do, e); });   // with the keyboard
    this.root.addEventListener('input', (e) => { const { set } = e.target.dataset; if (set) this.option(set, e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value)); });
    this.root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.enter) this.do(e.target.dataset.enter); });      // in a text field
    this.root.addEventListener('mouseover', (e) => { this.over = e.target.closest('[data-tip]')?.dataset.tip ?? null; });
    this.root.addEventListener('mouseleave', () => { this.over = null; });
    mapHands(this);
    const measure = () => { this.em = parseFloat(getComputedStyle(this.root).fontSize); };
    addEventListener('resize', measure); measure();
    this.after(4, () => this.root.querySelector('.warm').remove());
    this.open(world.party ? 'join' : 'title');
  }

  /** Writes only when something has changed. The browser is thankful. */
  put(el, html, name = 'html') {
    let k = this.kept.get(el); if (!k) this.kept.set(el, k = {});
    if (k[name] === html) return false;
    k[name] = html;
    if (name === 'html') el.innerHTML = html; else if (name === 'class') el.className = html; else el.setAttribute(name, html);
    return true;
  }

  show(match) {
    this.match = match; this.warned.clear(); this.pings = [];
    // Everybody has their own colours, on the screen too
    const paint = (name, color) => this.root.style.setProperty(`--${name}`, color), my = folk(match, world.me);
    for (const s of [1, 2, 3]) { const { ink, sign } = folk(match, s); paint(`ink${s}`, ink); paint(`sign${s}`, sign[0]); paint(`word${s}`, sign[1]); }
    for (const img of this.root.querySelectorAll('[data-pic]')) { const url = picture(img.dataset.pic); if (img.getAttribute('src') !== url) img.src = url; }
    paint('mine', my.sign[0]); paint('going', `${my.sign[0]}cc`); paint('myword', my.sign[1]); paint('chosen', my.bright ?? my.color);
    this.items.splice(0).forEach((i) => i.el.remove()); this.lastAlarm = null; this.drawer = false; this.sinceHigh = 0; this.waryAt = 0; this.willAt = null; this.visitors = [0, 0, 0, 0];
  }
  /** You only look on: the computer plays all three, or your Hall has fallen and the others play on. */
  get watching() { return world.watch || !!this.match?.sides[world.me]?.out; }

  option(name, value) { this.options[name] = value; save.set('options', this.options); if (name === 'hints' && value) { this.seen.clear(); save.set('hints', []); } }

  // ---------------------------------------------------------------- pages

  /** 'title', 'pause', 'help', 'end', those of lobby.js, or '' for the game itself. Time only stands still in the pause and while you read how to play, and never with friends. */
  open(name) {
    const { game } = world;
    this.before = this.page; this.page = name; this.drawer = false;
    this.el.page.innerHTML = name ? page(name, this) : '';
    this.el.play.classList.toggle('hidden', ['title', 'end'].includes(name) || game?.state === 'title');
    time.scale = ['pause', 'help'].includes(name) && game?.state === 'play' && !world.party ? 0 : 1;
    if (name) { world.hand?.stop(); if (game?.state === 'play') game.write(); }
  }

  do(what, e) {
    const [verb, x] = what.split(':'), { match, me, game, hand, camera, sound } = world;
    /** An order. `why`: a reason why it is not possible, as far as is known here. If there is none, it is on its way at once */
    const buy = (why, list, then) => { if (why) return hand.no(why); sound?.play('pick'); game.order(list, (answer) => { if (answer.why) hand.no(answer.why); else then?.(); }); };
    const verbs = {
      build: () => hand.choose(x), muster: () => buy(match.mayMuster(me, x), ['muster', x]), welcome: () => buy(match.mayWelcome(me), ['welcome']), moon: () => buy(match.mayMove(me, Number(x)), ['moon', Number(x)]), take: () => buy(match.mayTake(me, x), ['take', x]), refuse: () => game.order(['refuse']),
      lore: () => { this.drawer = !this.drawer; hand.stop(); }, learn: () => { if (!match.knows(me, x)) buy(match.mayLearn(me, x), ['learn', x], () => { this.drawer = !match.mayLearn(me, ''); }); },      // stays open as long as there are pearls for more
      out: () => game.letOut(), undo: () => game.order(['undo']), bell: () => game.order(['bell']), all: () => { const all = match.sides[me].squads.map((q) => q.id); hand.picked = new Set(hand.picked.size === all.length ? [] : all); sound?.play('pick'); }, hold: () => hand.fortify(),
      squad: () => { const s = match.sides[me].squads.find((q) => q.id === Number(x)); if (!s) return; if (e?.detail > 1) camera.look(s.x, s.z); hand.pick(s, e?.shiftKey); },
      go: () => { const [a, b] = x.split(' ').map(Number); camera.look(a, b, Math.min(camera.goal.far, 30)); }, hint: () => this.endHint(true), hints: () => { this.option('hints', false); this.endHint(true); },
      pause: () => this.open('pause'), help: () => this.open('help'), back: () => this.open(game.state === 'title' ? 'title' : this.page === 'help' && this.before === 'pause' ? 'pause' : ''),
      see: () => { const { grid } = match, i = match.halls[Number(x)]; camera.look(grid.x[i], grid.z[i], Math.min(camera.goal.far, 34)); },
      // Two of the three rivals live next to you. Whoever is clicked comes, or stays away
      rival: () => { const two = this.rivals, third = Object.keys(RIVALS).find((k) => !two.includes(k)); this.rivals = two.includes(x) ? [...two.filter((k) => k !== x), third] : [two[1], x]; save.set('rivals', this.rivals); this.open('title'); },
      start: () => game.begin(this.rivals), continue: () => game.goOn(), title: () => game.title(), once: () => (world.watch ? game.watch() : game.begin(match.rivals)), watch: () => game.watch(), speed: () => { game.speed = Number(x); }, pace: () => { this.option('pace', x); this.open('title'); }, friends: () => this.open('friends'),
      ...lobbyVerbs(this, x),
    };
    if (['lore', 'pause', 'help', 'back', 'rival', 'start', 'continue', 'pace', 'title', 'friends', 'watch', 'speed'].includes(verb)) sound?.play('pick');
    verbs[verb]?.();
  }

  // ---------------------------------------------------------------- messages

  /** A short answer right where the mouse is. */
  say(text) {
    const el = document.createElement('div'), { x, y } = input.mouse;
    el.className = 'rise'; el.innerHTML = `<span>${text}</span>`; el.style.transform = `translate(${clamp(x, 130, innerWidth - 130)}px, ${Math.max(60, y - 34)}px)`;
    this.root.querySelectorAll('.rise.word').forEach((o) => o.remove());
    el.classList.add('word'); (this.page ? this.root : this.signs).append(el);
    el.firstChild.addEventListener('animationend', () => el.remove());
  }
  /** A message on the left. `at` is a hex: a click on the message goes there. */
  tell(html, kind = '', at = null, sign = 'alarm') {
    const { grid } = this.match, place = at !== null ? { x: grid.x[at], z: grid.z[at] } : null;
    if (this.items.some((i) => i.html === html && i.t < 4)) return;
    const el = document.createElement('button');
    el.className = kind; el.innerHTML = `${icon(sign)}<span>${html}</span>`;
    if (place) { el.dataset.do = `go:${place.x.toFixed(1)} ${place.z.toFixed(1)}`; this.lastAlarm = place; if (kind === 'bad') this.pings.push({ ...place, at: performance.now() }); }
    this.el.news.append(el);
    this.items.push({ html, el, t: 0 });
    while (this.items.length > 6) this.items.shift().el.remove();
  }
  /** Big letters in the middle: the sea falls, or it is back. */
  herald(title, sub = '', bad = false) {
    const { banner } = this.el;
    banner.className = 'banner'; void banner.offsetWidth;       // so that the movement begins again
    banner.children[0].textContent = title; banner.children[1].innerHTML = sub;
    banner.className = `banner show${bad ? ' bad' : ''}`;
  }
  /** A line under the gauge: a sign that the sea gives. */
  omen(text, kind = '') { const { omen } = this.el; omen.className = 'omen'; void omen.offsetWidth; omen.innerHTML = `<span>${icon(kind === 'bad' ? 'alarm' : 'wave')} ${text}</span>`; omen.className = `omen show ${kind}`; }

  /** Something has happened in the match. What there is to say about it is in news.js */
  on(e) { if (world.game.state === 'play') news(this, e); }

  // ---------------------------------------------------------------- hints

  endHint(byHand) { if (this.hint) { this.seen.add(this.hint.id); save.set('hints', [...this.seen]); this.hint = null; if (byHand) this.hintRest = 0.4; } this.el.hint.classList.add('hidden'); }
  hints(dt) {
    const m = this.match;
    if (world.watch || !this.options.hints || this.page || this.drawer) { this.el.hint.classList.add('hidden'); return; }
    if (this.hint && (this.hint.until(m) || !this.hint.when(m))) this.endHint();
    if ((this.hintRest = Math.max(0, (this.hintRest ?? 0) - dt)) > 0) return;
    this.hint ??= HINTS.find((h) => !this.seen.has(h.id) && h.when(m) && !h.until(m)) ?? null;
    if (!this.hint) return;
    this.put(this.el.hint, `<p>${this.hint.text}</p>${this.hint.more ? `<button data-do="hint">Go on</button>` : ''}<button class="x" data-do="hints" title="No more hints">${icon('close')}</button>`);
    this.el.hint.classList.remove('hidden');
  }

  // ---------------------------------------------------------------- every frame

  update(dt) {
    const m = this.match = world.match, { game } = world;
    drawParty(this);
    if (!m || game.state === 'title') { this.tip(); return; }
    const me = m.sides[world.me], { stores } = this.el, will = this.will(m);
    this.el.play.classList.toggle('watching', this.watching); this.el.play.classList.toggle('nobody', world.watch);
    if (world.watch) for (const b of this.el.speeds.querySelectorAll('button')) this.put(b, b.dataset.do === `speed:${game.speed}` ? 'on' : '', 'class');
    this.sinceHigh = (this.sinceHigh ?? 0) + dt;
    GOODS.forEach((g) => { const el = stores.querySelector(`.${g}`); if (this.put(el.children[1], String(me.stock[g]))) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } this.put(el.children[2], will[g] ? `+${will[g]}` : ''); });
    // Who can be sent? Everybody who has nothing to do or is out by themselves. It lights up when something waits for your click
    const free = this.free = me.people.filter(yours).length, hands = stores.querySelector('.hands'), work = m.finds.some((f) => f.asks);
    this.put(hands.children[1], String(free)); this.put(hands.children[2], `of ${me.people.length} ready`);
    this.put(hands, `hands${free && work ? ' want' : ''}`, 'class');
    const army = stores.querySelector('.army'); this.put(army.children[1], String(me.squads.length)); this.put(army.children[2], `/ ${m.squadRoom(world.me)}`);

    drawGauge(this);
    drawFoes(this);
    drawMap(this);
    drawBar(this);
    this.hints(dt);
    this.warn();
    for (const i of this.items) { i.t += dt; if (i.t > 9) i.el.classList.add('gone'); }
    this.items = this.items.filter((i) => i.t < 9.7 || (i.el.remove(), false));
    this.tip();
  }
  /** What the land gives at the next high tide. Not worked out again in every frame. */
  will(m) { if (!this.willAt || time.now - this.willAt > 0.25 || time.now < this.willAt) { this.willAt = time.now; this.willBe = m.harvest(world.me); } return this.willBe; }

  /** Time to leave! Once for every find and every squad. */
  warn() {
    const m = this.match, { me } = world;
    if (m.phase !== 'low' || this.watching) return;
    this.visits(m, me);
    for (const f of m.finds) if (f.haste === 'now' && !this.warned.has(`f${f.id}`)) { this.warned.add(`f${f.id}`); this.tell(`Call them home: <b>${FINDS[f.kind].name}</b>`, 'bad', f.tile, 'wave'); world.sound?.play('warn'); } else if (!f.haste) this.warned.delete(`f${f.id}`);
    for (const [n, q] of m.sides[me].squads.entries()) if (q.haste === 'now' && !this.warned.has(`q${q.id}`)) { this.warned.add(`q${q.id}`); this.tell(`Squad ${n + 1} has to get off the sea floor! Press <b>R</b>`, 'bad', q.tile, 'wave'); world.sound?.play('warn'); } else if (!q.haste) this.warned.delete(`q${q.id}`);
  }

  /** A computer that sends an army says so (see march in general.js). A friend does not, so your people keep an eye on your waters. */
  visits(m, me) {
    if (time.now - (this.visitAt ?? 0) < 0.5 && time.now >= this.visitAt) return;
    this.visitAt = time.now;
    for (const s of m.others(me)) {
      const near = m.human(s) && !m.truce(me, s) ? m.sides[s].squads.filter((q) => q.men.length && waters(m, me, q.tile) && m.grid.steps(q.tile, m.halls[me]) < 10) : [];
      if (near.length && !(time.now - this.visitors[s] < 40 && time.now >= this.visitors[s])) { this.tell(`${near.length > 1 ? 'Squads' : 'A squad'} of ${Who(m, s)} ${near.length > 1 ? 'are' : 'is'} in your waters!`, 'bad', near[0].tile, 'banner'); this.omen(`Watch out: ${Who(m, s)} is coming!`, 'bad'); world.sound?.play('horn', { pitch: 0.9 }); }
      if (near.length) this.visitors[s] = time.now;
    }
  }

  /** The little window next to the mouse. What it says is in tips.js */
  tip() {
    if (input.mouse.dx || input.mouse.dy) this.stillSince = performance.now();
    const el = this.el.tip, html = this.over ? aboutThing(this, this.over) : this.page ? '' : aboutPlace(this);
    if (!html) { if (!this.hid) { el.classList.add('hidden'); this.hid = true; } return; }
    this.put(el, html);
    if (this.hid !== false) { el.classList.remove('hidden'); this.hid = false; }
    const { x, y } = input.mouse, w = el.offsetWidth, h = el.offsetHeight, px = clamp(x + 20, 8, innerWidth - w - 8), py = y + 26 + h > innerHeight - 8 || (this.over && y > innerHeight * 0.6) ? y - h - 18 : y + 24, at = `translate(${px}px, ${Math.max(8, py)}px)`;
    if (this.tipAt !== at) el.style.transform = this.tipAt = at;
  }
}
