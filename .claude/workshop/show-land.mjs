// Prints maps as text: node show-land.mjs [seed] [how many]. Land: # grass, T wood, ^ hill, H the Hall. Sea: 1 falls dry at a small tide, 2 at a middle tide, 3 at a great tide, . never. A is a rock.
import { makeLand } from '../../scripts/land.js';
import { TIDES } from '../../scripts/numbers.js';
const [seed = 1, many = 1] = process.argv.slice(2).map(Number);
for (let s = seed; s < seed + many; s++) {
  const t = Date.now(), { grid, kind, height, halls, isles } = makeLand(s), rows = new Map(), sum = { small: 0, middle: 0, great: 0, never: 0 };
  for (let i = 0; i < grid.count; i++) {
    const d = -height[i], c = halls.includes(i) ? 'H' : kind[i] === 'grass' ? '#' : kind[i] === 'wood' ? 'T' : kind[i] === 'hill' ? '^' : kind[i] === 'rock' ? 'A' : d < TIDES.small.depth ? '1' : d < TIDES.middle.depth ? '2' : d < TIDES.great.depth ? '3' : '.';
    if (kind[i] === 'sea') sum[c === '1' ? 'small' : c === '2' ? 'middle' : c === '3' ? 'great' : 'never']++;
    if (!rows.has(grid.r[i])) rows.set(grid.r[i], []);
    rows.get(grid.r[i]).push([grid.x[i], c]);
  }
  console.log(`map ${s}: ${grid.count} hexes, ${isles.length} islands, home to home ${grid.steps(halls[1], halls[2])} steps`, JSON.stringify(sum), `${Date.now() - t} ms`);
  for (const [r, list] of rows) console.log((r % 2 ? ' ' : '') + list.sort((a, b) => a[0] - b[0]).map(([, c]) => c).join(' '));
}
