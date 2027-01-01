// Everything on the screen that is only there when friends play together: the door (name and password), the lobby where everybody chooses a character,
// and the line that says why the time stands still. What it shows comes from the host, see party.js.
import { save } from 'spritez';
import { isMe, world } from './world.js';
import { icon } from './icons.js';
import { CHARACTERS, LORE, PACE, RIVALS } from './numbers.js';
import { Who, does, face, folk, goods } from './bits.js';

export const PORT = 29429;            // the same as in host/host.mjs
const safe = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '');
const field = (key, label, value, more = '') => `<label class="${key}">${label}<input data-door="${key}" value="${safe(value)}" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" ${more}></label>`;

export const PARTY_PAGES = {
  /** In the editor and in an exported game nobody can be a host. This page tells how it is done. */
  friends: () => `<div class="screen-page shade"><div class="sheet panel how"><h1>Play with friends</h1><p class="big">Up to three people on three islands. One of you is the host, and the others need nothing but a browser.</p>
    <ol><li>In the folder of the game, double-click <b>Host Archipelago</b>. The game opens in your browser.</li>
      <li>Think of a password, and open the lobby. It shows the address for your friends.</li>
      <li>Friends who are not in your house come through the internet. For them, your router has to forward the <b>port ${PORT} (TCP)</b> to this computer. You only do that once.</li>
      <li>Everybody chooses a character. Then you start the match.</li></ol>
    <div class="row"><button class="push main" data-do="title">Back</button></div></div></div>`,

  /** The door. The host opens the lobby here, and friends knock. The words are written by drawDoor. */
  join() {
    const { name, password } = save.get('friend', {});
    return `<div class="screen-page title door"><h1>Archipelago</h1><p class="motto"></p>
      <div class="fields">${field('name', 'Your name', name, 'maxlength="16" data-enter="enter"')}${field('password', 'Password', password, 'data-enter="enter"')}</div>
      <div class="row"><button class="push main" data-do="enter"></button></div><p class="says"></p></div>`;
  },

  /** Everybody chooses a character, and the host starts the match. What is in the boxes is written by drawLobby. */
  lobby() {
    return `<div class="screen-page shade lobby"><div class="sheet panel"><div class="headline"><h1></h1><div class="pace"></div></div><div class="seats"></div>
      <h3 class="ask"></h3><div class="cast"></div><div class="row"></div><div class="links"></div></div></div>`;
  },

  leave: () => `<div class="screen-page shade"><div class="sheet panel end"><h1>Leave the match?</h1><p class="big">The computer plays on for you. As long as the match goes on, you can come back and take your island again.</p>
    <div class="row"><button class="push main" data-do="back">Stay</button><button class="push" data-do="gone">Leave</button></div></div></div>`,
  stop: () => `<div class="screen-page shade"><div class="sheet panel end"><h1>End the match?</h1><p class="big">It ends for everybody, and nobody wins. All of you go back to the lobby.</p>
    <div class="row"><button class="push main" data-do="back">Play on</button><button class="push" data-do="over">End it</button></div></div></div>`,
};

/** What the buttons on these pages do. */
export function lobbyVerbs(hud, x) {
  const { party, game } = world;
  if (!party) return {};
  const value = (key) => hud.root.querySelector(`[data-door=${key}]`)?.value.trim() ?? '', home = game.state === 'title' ? 'lobby' : '';
  return {
    enter: () => { if (party.line === 'out' && (party.host || party.open)) party.join(value('name'), value('password')); },
    choose: () => party.send({ choose: x }), ready: () => party.send({ ready: !party.mine?.ready }), pace: () => party.send({ pace: x }), launch: () => party.send({ start: 1 }), enlist: () => party.send({ enlist: 1 }),
    chair: () => { const [n, mind] = x.split(' '); party.send({ chair: Number(n), mind: mind ?? '' }); }, remove: () => party.send({ remove: Number(x) }),
    halt: () => { party.send({ halt: x === 'on' }); if (hud.page === 'pause') hud.open(''); }, onward: () => party.send({ onward: 1 }),
    word: () => party.send({ password: value('word') }), back: () => hud.open(hud.page === 'help' && hud.before === 'pause' ? 'pause' : home),
    leave: () => hud.open('leave'), gone: () => { party.send({ leave: 1 }); party.leave(); }, stop: () => hud.open('stop'), over: () => { party.send({ end: 1 }); hud.open(home); }, tolobby: () => party.leave(), quit: () => party.quit(),
    copy: () => { const text = hud.root.querySelector(`[data-link=${x}]`)?.textContent ?? ''; navigator.clipboard?.writeText(text).then(() => hud.say('Copied.'), () => hud.say('That did not work. Mark it and press Ctrl and C.')); },
  };
}

/** Called in every frame. */
export function drawParty(hud) {
  const { party } = world;
  if (!party) return;
  if (!party.awake) party.wake();
  if (hud.page === 'join') drawDoor(hud, party); else if (hud.page === 'lobby' && party.lobby) drawLobby(hud, party);
  hud.put(hud.el.party, standing(party));
}

let ails;
/** Is there anything about this computer that would spoil the game? In words, or '' when all is well. */
function ailment() {
  if (!matchMedia('(any-pointer: fine)').matches) return 'This game needs a computer with a mouse. On a phone you can only look in at the door.';
  const gl = document.querySelector('canvas').getContext('webgl2'), card = gl?.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|software|basic render|llvmpipe/i.test(card ? gl.getParameter(card.UNMASKED_RENDERER_WEBGL) : '') ? 'Your browser draws without your graphics card, and that is very slow. Switch on “graphics acceleration” in its settings.' : '';
}

function drawDoor(hud, party) {
  const { host, open, reached, line } = party, page = hud.el.page.firstChild, q = (s) => page.querySelector(s), busy = line !== 'out';
  hud.put(q('.motto'), !reached ? 'Nobody answers. The host has to start the game first. This page looks again every few seconds.'
    : host ? (open ? 'Your lobby is open. Come in!' : 'You are the host. Think of a password and open the lobby. Your friends join in their browsers, and need nothing else.')
    : open ? 'Your friends are waiting. Tell them who you are. The host knows the password.' : 'You have found the islands, but the host has not opened the lobby yet. This page looks again every few seconds.');
  hud.put(q('.fields'), `fields${reached ? '' : ' hidden'}${host && open ? ' known' : ''}`, 'class');
  const button = q('[data-do=enter]');
  hud.put(button, busy ? 'One moment…' : host && !open ? 'Open the lobby' : open ? 'Go in' : 'Waiting for the host…');
  hud.put(button, `push${!busy && (host || open) ? ' main' : ''}${reached ? '' : ' hidden'}`, 'class');
  hud.put(q('.says'), party.problem ? `<span class="bad">${party.problem}</span>` : host && !open ? 'Do not take a password that you also use somewhere else.' : (ails ??= ailment()));
}

function drawLobby(hud, party) {
  const { lobby, host } = party, { seats, phase, pace, links, password } = lobby, page = hud.el.page.firstChild, q = (s) => page.querySelector(s), running = phase === 'match', { mine } = party;
  const people = seats.filter((s) => s.name), waits = people.filter((s) => !s.ready).map((s) => (s === mine ? 'you' : safe(s.name)));
  hud.put(q('h1'), running ? `The match is in tide ${lobby.tide}` : 'The lobby');
  const paces = Object.keys(PACE);
  hud.put(q('.pace'), host && !running ? `<button class="push" data-do="pace:${paces[(paces.indexOf(pace) + 1) % paces.length]}">${icon('clock')} Pace: ${PACE[pace].name}</button><em>${sayPace(pace)}</em>` : `<span>${icon('clock')} Pace: ${PACE[pace].name}</span><em>${sayPace(pace)}</em>`);

  hud.put(q('.seats'), seats.map((s, i) => {
    const n = i + 1, c = CHARACTERS[s.who], tint = c ? `style="--c:${c.color}"` : '';
    if (s.name) return `<div class="seat${s === mine ? ' me' : ''}${s.ready ? ' set' : ''}" ${tint}>${face(s.who)}<div><h2>${safe(s.name)}${s === mine ? ' <em>(you)</em>' : ''}</h2><p>${c?.name ?? 'Still has to choose'}</p></div>
      <span class="state">${!s.here ? 'Has lost the connection' : running ? (s.plays ? 'Plays' : s === mine && s.mind ? '<button class="push main" data-do="enlist">Play this island</button>' : 'Waits') : s.ready ? `${icon('check')} Ready` : c ? 'Not ready yet' : ''}</span>${host && s !== mine ? `<button class="x" data-do="remove:${n}" title="Send away">${icon('close')}</button>` : ''}</div>`;
    const words = s.mind ? `The computer plays, ${RIVALS[s.mind].title.toLowerCase()}` : 'Nobody lives here';
    return `<div class="seat free" ${tint}>${face(s.who)}<div><h2>${running ? c?.name ?? 'Empty' : 'A free island'}</h2><p>${running ? words : `If nobody comes: ${s.mind ? `<b>${c.name}</b>, the computer` : 'nobody lives here'}`}</p></div>
      ${host && !running ? `<div class="minds">${[...Object.keys(RIVALS), ''].map((k) => `<button class="${k === s.mind ? 'on' : ''}" data-do="chair:${n} ${k}">${k ? RIVALS[k].title : 'Nobody'}</button>`).join('')}</div>` : ''}</div>`;
  }).join(''));

  hud.put(q('.ask'), running ? '' : mine?.who ? `You are ${CHARACTERS[mine.who].name}` : 'Choose your character');
  hud.put(q('.cast'), running ? '' : Object.entries(CHARACTERS).map(([k, c]) => {
    const by = seats.find((s) => s.name && s.who === k), taken = by && by !== mine, lore = LORE[c.knows];
    return `<button class="hero${taken ? ' taken' : by ? ' on' : ''}" style="--c:${c.color}" ${taken ? '' : `data-do="choose:${k}"`}>${face(k)}<h2>${c.name}</h2><p class="${taken ? 'by' : ''}">${taken ? safe(by.name) : c.says}</p><div class="gift"><b>${icon(c.knows)} ${lore.name}</b> ${lore.says}${c.brings ? ` <em>And ${goods(c.brings)} to begin with.</em>` : ''}</div></button>`;
  }).join(''));

  const all = !waits.length, note = party.note && performance.now() - party.noteAt < 7000 ? `<span class="bad">${safe(party.note)}</span>` : '';
  hud.put(q('.row'), running ? `${host ? '<button class="push" data-do="stop">End the match</button>' : ''}<span class="wait">${mine?.plays ? '' : mine?.mind ? 'The computer plays your island right now. You can take over.' : 'You can play in the next match.'}</span><button class="push" data-do="quit">Leave the lobby</button>`
    : `${host ? `<button class="push${all ? ' main' : ''}" data-do="launch">${all ? 'Start the match' : 'Start anyway'}</button>` : `<button class="push${mine?.ready || !mine?.who ? '' : ' main'}${mine?.who ? '' : ' no'}" data-do="ready">${mine?.ready ? `${icon('check')} You are ready` : 'I am ready'}</button>`}<button class="push" data-do="quit">Leave the lobby</button>
      <span class="wait">${note || (all ? (host ? '' : 'Everybody is ready. The host starts the match.') : `Not ready yet: ${list(waits)}.`)}</span>`);

  // Only the host sees this: how friends get here. Written only once, so that nobody writes into a text field that has just changed
  if (!host || !links) return;
  const box = q('.links');
  if (!box.firstChild) box.innerHTML = `<h3>How your friends get here</h3><div class="link"><span>In your house</span><b data-link="near"></b><button data-do="copy:near">Copy</button></div>
    <div class="link"><span>Through the internet</span><b data-link="far"></b><button data-do="copy:far">Copy</button></div><div class="link"><span>Password</span><b data-link="word"></b><button data-do="copy:word">Copy</button></div><div class="link"><span></span><input data-door="word" data-enter="word" maxlength="24" placeholder="another one" autocomplete="off" spellcheck="false"><button data-do="word">Change</button></div>
    <p>For the internet, your router has to forward the port ${PORT} (TCP) to this computer, ${safe(links.lan)}. What is your address on the internet? Search for “what is my IP”, and write it down here:
    <input data-door="address" value="${safe(save.get('address', ''))}" maxlength="60" placeholder="such as 203.0.113.7" autocomplete="off" spellcheck="false"></p>`;
  const address = q('[data-door=address]').value.trim().replace(/^https?:\/\//, '').replace(/[/\s].*$/, '').replace(/:\d+$/, '');
  if (address !== (party.address ??= save.get('address', ''))) save.set('address', party.address = address);
  hud.put(q('[data-link=near]'), safe(links.near));
  hud.put(q('[data-link=far]'), address ? `http://${safe(address)}:${PORT}` : `http://<i>your address</i>:${PORT}`);
  hud.put(q('[data-link=word]'), safe(password));
}
/** The last page of a match with friends, or of one where you only looked on: how it went for all of them. */
export function partyEnd(m) {
  const { party, watch, game } = world, { side, how, tide } = m.over, won = isMe(side), name = Who(m, side), all = [1, 2, 3].filter((k) => m.sides[k].out >= 0), row = (label, f) => `<tr><td>${label}</td>${all.map((k) => `<td><b>${f(m.sides[k].tally, k)}</b></td>`).join('')}</tr>`;
  const says = { conquest: won ? 'No other Hall stands any more. From now on, the whole sea floor is yours.' : `No other Hall stands any more. The whole sea floor belongs to ${name} now.`, light: won ? 'Your lighthouse has shone through the whole tide. From now on, every ship finds its way to you.' : `The lighthouse of ${name} has shone through the whole tide, and all ships go there now.` }[how];
  return `<div class="screen-page shade"><div class="sheet panel end">${face(folk(m, side).who)}<h1>${won ? 'You have won' : watch ? `${name} ${does(m, side, 'has', 'have')} won` : folk(m, side).friend ? `${name} has won` : 'The computer has won'}</h1><p class="big">${says}</p><table class="all"><tr><td></td>${all.map((k) => `<th class="s${k}">${Who(m, k)}</th>`).join('')}</tr>
    ${row(`${icon('food')} carried home`, (s) => s.food)}${row(`${icon('timber')} carried home`, (s) => s.timber)}${row(`${icon('pearls')} carried home`, (s) => s.pearls)}${row('People taken by the sea', (s) => s.swept)}${row('Enemy squads beaten', (s) => s.beaten)}${row('Buildings torn down', (s) => s.torn)}${row('Hall', (s, k) => (m.sides[k].out ? `fell in tide ${m.sides[k].out}` : 'stands'))}</table>
    <div class="row">${watch ? '<button class="push main" data-do="watch">Watch another match</button><button class="push" data-do="title">To the title</button>' : '<button class="push main" data-do="tolobby">Back to the lobby</button>'}</div><p style="margin-top:.8em"><em>${tide} tide${tide > 1 ? 's' : ''}${watch ? `. Match ${game.seen.seed} of ${game.seen.names.join(', ')}` : party.line === 'in' ? '' : '. The connection to the host is gone'}</em></p></div></div>`;
}
const sayPace = (pace) => (pace === 'waits' ? 'At high tide no time runs. The sea falls when all of you are ready.' : PACE[pace].says);

/** Why the time stands still, if it does. */
function standing(party) {
  const box = (title, text = '', button = '') => `<div class="panel"><h2>${title}</h2>${text ? `<p>${text}</p>` : ''}${button}</div>`;
  if (party.line === 'lost') return box('The connection to the host is gone', 'It is tried again and again. Your island waits for you.', party.tries > 8 ? '<button class="push" data-do="quit">Give up</button>' : '');
  if (!party.playing || party.round.match.over) return '';
  if (party.waiting) { const { names, left } = party.waiting; return box(names.length ? `Waiting for ${list(names.map(safe))}` : 'Everybody gets ready', names.length && left ? `It goes on without them in ${left} s.` : '', names.length && left < 42 && left ? '<button class="push" data-do="onward">Go on without them</button>' : ''); }
  if (party.halt) return box(`${party.halt === party.mine?.name ? 'You have' : `${safe(party.halt)} has`} stopped the time`, 'You can look around, but nobody can do anything.', '<button class="push main" data-do="halt:off">Go on</button>');
  return party.silent ? box('Waiting for the host') : '';
}
