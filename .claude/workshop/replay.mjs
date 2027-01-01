// Plays a match again that somebody has watched ("Watch a match" at the title), and writes down what happened in every tide:
// node replay.mjs 48213 fierce,gentle,fair [longer]     The number and the names stand on the pause page and on the last page. `longer` is 1, or 1.4 at the relaxed pace.
// It is the same match to the last digit, because both take the same steps (Round.step in scripts/round.js). TIDE=6 shows only that tide, with everything that is torn down or lost.
import { Round, BEAT } from '../../scripts/round.js'; import { BUILDINGS, LORE, RIVALS } from '../../scripts/numbers.js';
const [seed = '1', who = 'gentle,fair,fierce', longer = '1'] = process.argv.slice(2), names = who.split(',').map((k) => k.trim()), only = Number(process.env.TIDE ?? 0);
if (names.length !== 3 || names.some((k) => !RIVALS[k])) { console.log(`Three of these, with commas: ${Object.keys(RIVALS).join(', ')}`); process.exit(1); }
const r = Round.begin({ seed: Number(seed), longer: Number(longer), seats: names.map((k) => ({ who: k, mind: k })) }), m = r.match, name = (s) => (s ? RIVALS[names[s - 1]].name : 'nobody'), lines = [];
const say = (text) => { if (!only || only === m.tide) lines.push(text); }, state = () => { for (const s of m.in) { const x = m.sides[s]; say(`  ${name(s).padEnd(18)} ${Object.values(x.stock).join('/').padEnd(11)} ${x.people.length} people, squads: ${x.squads.map((q) => `${q.men.length} ${q.kind}`).join(', ') || 'none'}, ${m.ready(s).length - 1} buildings, Hall ${Math.round(m.house[m.halls[s]].hp / m.house[m.halls[s]].max * 100)}%, light ${m.houses(s, 'light')[0]?.stage ?? 0}, lessons: ${x.lore.map((k) => LORE[k].name).join(', ') || 'none'}`); } };
const SAY = {
  low: (e) => { say(`Tide ${m.tide}, ${m.sea.kind}`); state(); }, march: (e) => `${name(e.side)} against ${name(e.against)}${e.light ? ', for the light' : ''}`, learned: (e) => `${name(e.side)} learns ${LORE[e.what].name}`,
  broken: (e) => e.side && `${name(e.side)} loses a squad ${e.how === 'swept' ? 'to the sea' : `to ${name(e.by)}`}`, ruined: (e) => `${name(e.by)} tears down ${BUILDINGS[e.what].name} of ${name(e.side)}`, fallen: (e) => `THE HALL OF ${name(e.side)} FALLS to ${name(e.by)}`,
  claimed: (e) => `${name(e.side)} takes ${m.isles[e.isle].home ? `the island of ${name(m.isles[e.isle].home)}` : `a ${m.isles[e.isle].name}`}${e.from ? ` from ${name(e.from)}` : ''}`, lit: (e) => `THE LIGHT OF ${name(e.side)} SHINES`, dimmed: (e) => `${name(e.by)} puts out the light of ${name(e.side)}`, over: (e) => `${name(e.side)} WINS by ${e.how}, tide ${e.tide}`,
};
while (!m.over && m.tide < 40) { r.step(BEAT); for (const e of m.events.splice(0)) { const text = SAY[e.type]?.(e); if (text) say(`    ${m.phase === 'low' ? `${Math.round(m.clock)} s` : 'high'}`.padEnd(11) + text); } }
console.log(lines.join('\n')); console.log(`sum ${r.sum()}`);
