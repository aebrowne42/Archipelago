// Finding the way on a sea floor that opens and closes. Every hex has a time at which it falls dry and a time at which it
// is under water again, so a way can be planned ahead: "walk to the edge, wait until the sea is out, go on".
import { WIDE } from './hex.js';

/** A list that always gives back the smallest number first. */
class Queue {
  keys = []; items = [];
  get size() { return this.keys.length; }
  push(key, item) {
    const { keys, items } = this;
    let i = keys.length;
    keys.push(key); items.push(item);
    while (i > 0) { const up = (i - 1) >> 1; if (keys[up] <= key) break; keys[i] = keys[up]; items[i] = items[up]; i = up; }
    keys[i] = key; items[i] = item;
  }
  pop() {
    const { keys, items } = this, top = items[0], key = keys.pop(), item = items.pop(), n = keys.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && keys[c + 1] < keys[c]) c++; if (keys[c] >= key) break; keys[i] = keys[c]; items[i] = items[c]; i = c; }
      keys[i] = key; items[i] = item;
    }
    return top;
  }
}

/**
 * When could somebody be at every hex, who starts at `from` at second `now`? `times` has the opening and closing time of each hex.
 * `closed(i)` says which hexes are never entered. `wet`: { open, close, pace }: outside these times a hex is deep, and crossed slowly. Gives { at, before }: the time of arrival, and the hex before it on the way.
 */
export function spread(grid, times, from, now, speed, closed, goal = -1, wet = null) {
  const { count, near } = grid, { open, close } = times, at = new Float64Array(count).fill(Infinity), before = new Int32Array(count).fill(-1), done = new Uint8Array(count), queue = new Queue(), step = WIDE / speed;
  at[from] = now;
  queue.push(now, from);
  while (queue.size) {
    const i = queue.pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === goal) break;
    for (const n of near[i]) {
      if (done[n]) continue;
      const slow = closed(n);
      if (slow === true) continue;
      const go = Math.max(at[i], open[n]), long = step * (slow || 1), t = go + (wet && (go < wet.open[n] || go + long > wet.close[n]) ? long / wet.pace : long);
      if (t >= close[n] || t >= at[n]) continue;
      at[n] = t; before[n] = i;
      queue.push(t, n);
    }
  }
  return { at, before };
}

/** The hexes to walk through, from the first step to the goal. Empty when it is already there, null when there is no way. */
export function wayTo({ at, before }, goal) {
  if (at[goal] === Infinity) return null;
  const way = [];
  for (let i = goal; before[i] >= 0; i = before[i]) way.push(i);
  return way.reverse();
}

/**
 * The last moment at which you can leave every hex and still get to a safe one before the sea is back.
 * `wet`: { close, pace }: after this time a hex can still be crossed, but only slowly. The answer also knows the way: `next` is the hex to go to.
 */
export function lastCalls(grid, times, safe, speed, closed, wet = null) {
  const { count, near } = grid, { close } = times, last = new Float64Array(count).fill(-Infinity), next = last.next = new Int32Array(count).fill(-1), done = new Uint8Array(count), queue = new Queue(), step = WIDE / speed;
  for (let i = 0; i < count; i++) if (safe(i)) { last[i] = 1e9; queue.push(-1e9, i); }
  while (queue.size) {
    const i = queue.pop();
    if (done[i]) continue;
    done[i] = 1;
    for (const n of near[i]) {
      if (done[n] || closed(n) === true) continue;
      // Leave n so early that i is still dry when you get there, and that you can go on from i in time.
      const till = Math.min(last[i], close[i]), walk = wet ? Math.max(Math.min(till, wet.close[i], wet.close[n]) - step, till - step / wet.pace) : till - step, t = Math.min(close[n], walk);
      if (t <= last[n]) continue;
      last[n] = t; next[n] = i;
      queue.push(-t, n);
    }
  }
  return last;
}
