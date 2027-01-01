// The big pages: title, pause, how to play, and the end of a match. Those that are only there for friends are in lobby.js.
import { save } from 'spritez';
import { world } from './world.js';
import { icon } from './icons.js';
import { PACE, RIVALS } from './numbers.js';
import { Who, face, who } from './bits.js';
import { neighbours } from './world.js';
import { PARTY_PAGES, partyEnd } from './lobby.js';

const COLORS = { gentle: '#9fdc7c', fair: '#f4c655', fierce: '#ff8068' };
// How hard it gets with these two as neighbours
const PAIRS = { 'fair gentle': 'Good for a first match. You will mostly be left in peace.', 'fierce gentle': 'One leaves you alone, the other one does not. Your people still watch the tide by themselves.', 'fair fierce': 'For those who know the sea. Nobody helps you here, and your people no longer watch the tide by themselves.' };

const PAGES = {
  ...PARTY_PAGES,
  title(hud) {
    hud.rivals ??= save.get('rivals', ['gentle', 'fair']);
    const two = hud.rivals, going = world.game?.saved(), won = save.get('won', {}), paces = Object.keys(PACE), pace = PACE[hud.options.pace] ? hud.options.pace : 'lively';
    return `<div class="screen-page title"><h1>Archipelago</h1><p class="motto">The sea never stands still. While it is high, it guards your island. When it falls, everything lies open: the riches on the sea floor, and the way to your neighbours.</p>
      <h3>Two of them live on the other islands. Click to change who.</h3><div class="rivals">${Object.entries(RIVALS).map(([k, r]) => `<button class="rival${two.includes(k) ? ' on' : ''}" data-do="rival:${k}" style="--c:${COLORS[k]};--own:${r.ink}"><div class="head">${face(k)}<div><h2>${r.name}</h2><span class="how">${r.title}${won[k] ? ` · beaten ${won[k]}×` : ''}</span></div></div><p>${r.says}</p></button>`).join('')}</div><p class="says">${PAIRS[[...two].sort().join(' ')]}</p>
      <div class="row"><button class="push${going ? '' : ' main'}" data-do="start">New island</button>${going ? `<button class="push main" data-do="continue">Go on: tide ${going.tide}</button>` : ''}<button class="push" data-do="friends">${icon('ranks')} Play with friends</button><button class="push" data-do="watch">${icon('eye')} Watch a match</button><button class="push" data-do="help">How to play</button>
      <button class="push" data-do="pace:${paces[(paces.indexOf(pace) + 1) % paces.length]}">${icon('clock')} Pace: ${PACE[pace].name}</button></div><p class="says">${PACE[pace].says}</p></div>`;
  },
  pause(hud) {
    const o = hud.options, slide = (name, label) => `<label>${label}<input type="range" min="0" max="1" step="0.05" value="${o[name]}" data-set="${name}"></label>`, tick = (name, label) => `<label>${label}<input type="checkbox" style="width:auto" ${o[name] ? 'checked' : ''} data-set="${name}"></label>`;
    const { party } = world, top = party ? ['Options', '<button class="push" data-do="halt:on">Stop the time for everybody</button>'] : ['Pause', ''], ways = !party ? '<button class="push" data-do="title">To the title</button>' : `<button class="push" data-do="leave">Leave the match</button>${party.host ? '<button class="push" data-do="stop">End the match for everybody</button>' : ''}`;
    return `<div class="screen-page shade"><div class="sheet panel"><h1>${top[0]}</h1><div class="choices"><button class="push main" data-do="back">Go on</button>${top[1]}<button class="push" data-do="help">How to play</button>${slide('music', 'Music')}${slide('sounds', 'Sounds')}${tick('hints', 'Hints')}${tick('clock', 'Show how much time is left')}${ways}</div><p style="margin-top:.8em;max-width:19em"><em>${party ? 'The match goes on while you read this.' : world.watch ? `This is match ${world.game.seen.seed} of ${world.game.seen.names.join(', ')}. Write that down if something looks wrong: the same match can be played again. It is not saved.` : 'The game is saved at every high tide. If you leave at low tide, you go on from the high tide before.'}</em></p></div></div>`;
  },
  help() {
    const part = (title, text) => `<div><h3>${title}</h3><p>${text}</p></div>`;
    return `<div class="screen-page shade"><div class="sheet panel"><h1>How to play</h1><div class="pages">
      ${world.party ? part('With friends', 'The time goes on while you read this. The sea only falls early when <b>all of you</b> say that you are ready. Does somebody have to go for a moment? In the options (P) everybody can stop the time for all.') : ''}
      ${part('The sea is the clock', 'It falls and comes back by itself. The first tides are short, later they last longer. It gives signs before it turns: the bell of the buoy, restless waves, and the light. It falls at dawn and is back at dusk.')}
      ${part('High tide: safe', 'Nobody can cross. A <b>ship</b> brings three offers, and you can take one. Food and timber <b>float past</b>, and your people row out for them. Your squads rest, and your land gives its harvest.')}
      ${part('Low tide: go out', 'The sea floor falls dry. Take the little islands, guard your people, raid. Whoever still stands out there when the sea is back is lost.')}
      ${part('Your people', 'They build by themselves, and more hands build faster. Whoever has nothing to build fetches <b>food and timber</b> from your waters, and is careful. For <b>pearls</b> they wait for your click. Each click sends one, who goes again until nothing is left.')}
      ${part('Your squads', 'Click a squad, then click where it should go or what it should attack. That is one order. Then the next squad. Click a chosen squad again to let it go. A flag shows where they are heading. <b>Fortify</b> them (F), and they stay on their island with cover from arrows, whoever tries to lure them away.')}
      ${part('Your island, at any time', 'Build, call newcomers, muster squads, take lessons. What is not finished yet can be taken back: right click it.')}
      ${part('The last call', 'When the sea turns, whoever you have sent gets greedy: full baskets, but a longer way. A <b>yellow</b> sign: they will just make it home. A <b>red</b> sign: they will not, unless you call them. Click it, or ring the bell for everybody.')}
      ${part('The moon', `${icon('small')} <b>Small</b> tides bare only the beaches. ${icon('middle')} <b>Middle</b> tides reach the little islands and, after a long march, your neighbours. ${icon('great')} <b>Great</b> tides bare everything: the richest finds, and a way for armies. The gauge at the top shows what comes next, and a <b>Moon shrine</b> can change it.`)}
      ${part('Your neighbours', 'They also fight each other. At the top right you see what they are up to, and before they attack you there is a warning. Some leave you alone as long as you leave them alone, others go for the richest or the weakest. A <b>tower</b> and squads at home keep most of them away.')}
      ${part('Fighting', 'Spears topple stilt walkers, stilt walkers catch bows, bows wear down spears. Squads you order together march together. Whatever you tear down pays you <b>half of what it cost</b>. When a Hall has fallen, a squad can take the whole island.')}
      ${world.party ? part('Two ways to win', 'In war: tear down the <b>Halls</b> of both neighbours. In peace: build the <b>Great Lighthouse</b> in three stages, and guard it through one whole low tide. While a light shines, all others stand together against it.')
        : part('Winning in war', 'Tear down the <b>Halls</b> of both neighbours. Beat their soldiers first, and come with many squads.') + part('Winning in peace', 'Build the <b>Great Lighthouse</b> in three stages, and guard it through one whole low tide. While a light shines, all others stand together against it: you against them, or with one of them.')}</div>
      <div class="keys">${[['Click', 'choose, give an order, send'], ['Right click', 'call people back, take back a building'], ['Wheel, drag', 'zoom and move (also W A S D)'], ['1 to 8, Q', 'choose a squad, or all of them'], ['Shift', 'choose several, or give several orders'], ['R', 'squads leave the sea floor'], ['F', 'fortify: squads stay on their island'], ['B', 'the bell: everybody home'], ['H, M', 'your island, all islands'], ['Space', 'go to the last message'], ['L', 'lessons'], ['Backspace', 'take back the last order'], ['Enter', 'let the sea fall now'], ['P', 'pause']].map(([key, what]) => `<b>${key}</b><span>${what}</span>`).join('')}</div>
      <div style="text-align:center;margin-top:1.1em"><button class="push main" data-do="back">Got it</button></div></div></div>`;
  },
  end() {
    if (world.party || world.watch) return partyEnd(world.match);
    const { match: m, me } = world, won = m.over.side === me, name = who(m, m.over.side), s = m.sides[me].tally;
    const says = { conquest: won ? 'No other Hall stands any more. From now on, the whole sea floor is yours.' : `${Who(m, m.over.side)} tore down your Hall, and the sea closes over your island’s story.`, light: won ? 'Your lighthouse has shone through the whole tide. From now on, every ship finds its way to you.' : `The lighthouse of ${name} has shone through the whole tide, and all ships go to them now. Next time, tear it down as soon as its third stage stands.` }[m.over.how];
    return `<div class="screen-page shade"><div class="sheet panel end"><h1>${won ? 'You have won' : 'You have lost'}</h1><p class="big">${says}</p><table><tr><td>Tides</td><td><b>${m.over.tide}</b></td></tr><tr><td>Carried home</td><td><b>${s.food}</b> ${icon('food')} &ensp;<b>${s.timber}</b> ${icon('timber')} &ensp;<b>${s.pearls}</b> ${icon('pearls')}</td></tr><tr><td>People taken by the sea</td><td><b>${s.swept}</b></td></tr><tr><td>Enemy squads beaten</td><td><b>${s.beaten}</b></td></tr><tr><td>Buildings torn down</td><td><b>${s.torn}</b></td></tr>${neighbours(m).map((k) => `<tr><td>${Who(m, k)}</td><td>${m.sides[k].out ? `fell in tide <b>${m.sides[k].out}</b>` : `<b>${m.ready(k).length}</b> buildings, <b>${m.sides[k].squads.length}</b> squads`}</td></tr>`).join('')}</table><div class="row"><button class="push main" data-do="once">Once more</button><button class="push" data-do="title">To the title</button></div></div></div>`;
  },
};
export const page = (name, hud) => PAGES[name](hud);
