// A pair of hands for the tests: they move the real mouse and press real keys on the real page.
export function hands(g) {
  const { page, step } = g;
  /** Runs a piece of code inside the game. `world` and `a` are known there. */
  const W = (code, a) => g.run(new Function('a', `return (async () => { const { world } = await import('/scripts/world.js'); const m = world.match, me = m?.sides[1], { hand, hud, camera, signs, board } = world; ${code} })()`), a);
  const move = async (x, y) => { await page.mouse.move(x, y); await step(2); };
  const click = async (x, y, { button = 'left', hold = 2, shake = 0 } = {}) => { await move(x, y); await page.mouse.down({ button }); await step(1); if (shake) { await page.mouse.move(x + shake, y + shake / 2); await step(1); } await step(hold); await page.mouse.up({ button }); await step(2); };
  /** Where a hex is on the screen. `up` = metres above it, for the sign of a find. */
  const at = (tile, up = 0) => W('signs.aim(); const y = board.heightAt(m.grid.x[a.tile], m.grid.z[a.tile]); return signs.place(m.grid.x[a.tile], (a.up ? Math.max(y, world.sea.object.position.y) : y) + a.up, m.grid.z[a.tile]);', { tile, up });
  return {
    W, move, click, at,
    press: async (selector) => { const b = await page.locator(selector).first().boundingBox(); if (!b) throw new Error(`There is no ${selector}`); await click(b.x + b.width / 2, b.y + b.height / 2); },
    there: (selector) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().width > 0; }, selector),
    text: (selector) => page.evaluate((s) => document.querySelector(s)?.textContent.trim() ?? '', selector),
    key: async (k, times = 1) => { for (let i = 0; i < times; i++) { await page.keyboard.down(k); await step(2); await page.keyboard.up(k); await step(2); } },
    tile: async (tile, options = {}) => { const p = await at(tile, options.up ?? 0); await click(p.x, p.y, options); },
    find: async (tile, options = {}) => { const p = await at(tile, 0.95); await click(p.x, p.y, options); },
    /** Lets the match run on without drawing: for so many seconds, until something is true, or until the sea turns from high to low or back. */
    skip: (seconds, until = 'false') => W(`const f = new Function('m', 'return ' + a.until), { phase } = m; for (let i = 0; i < a.seconds * 20 && m.phase === phase && !f(m); i++) { for (const r of world.game.minds) r.step(0.05); m.step(0.05); } return m.clock;`, { seconds, until }),
  };
}
