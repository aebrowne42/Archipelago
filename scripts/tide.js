// How the sea falls and rises. Everybody can know in advance when a hex falls dry and when it is under water again:
// the game uses that to find ways, to warn people, and to draw the curve at the top of the screen.
import { EARLY, HIGH, MOON, MOON_FIRST, TIDES } from './numbers.js';
import { asin, pow, sin } from './exact.js';

const ROUND = 0.7;   // smaller: the sea falls quicker, stays low for longer, and comes back quicker

/** 0 at the beginning and the end of a low tide, 1 in the middle. */
export const lowness = (share) => pow(sin(Math.PI * Math.min(1, Math.max(0, share))), ROUND);

/** How high the sea stands after so many seconds, in levels. 0 is high tide. */
export const seaLevel = (tide, clock) => -tide.depth * lowness(clock / tide.seconds);

/** When does a hex of this height fall dry, and when is it under water again? In seconds. */
export function dryTimes(tide, height) {
  if (height >= 0) return [-Infinity, Infinity];
  const share = -height / tide.depth;
  if (share >= 1) return [Infinity, -Infinity];   // it never does
  const x = asin(pow(share, 1 / ROUND)) / Math.PI;
  return [x * tide.seconds, (1 - x) * tide.seconds];
}

export const SIZES = ['small', 'middle', 'great'];
/** Which tide is number n, if nobody moves the moon? And how long do low and high tide last? */
export const moonAt = (n) => MOON_FIRST[n - 1] ?? MOON[(n - 1 - MOON_FIRST.length) % MOON.length];
export const makeTide = (n, kind, longer = 1) => ({ kind, depth: TIDES[kind].depth, seconds: TIDES[kind].seconds * (EARLY[n - 1] ?? 1) * longer });
export const highSeconds = (n) => (n === 1 ? HIGH.first : Math.min(HIGH.most, HIGH.second + HIGH.more * (n - 2)));
