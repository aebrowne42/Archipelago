// Takes pictures of the world at different heights of the sea: node look.mjs [level] [far] [x] [z]
import { game } from './play.mjs';
const g = await game();
const views = process.argv[2] ? [process.argv.slice(2).map(Number)] : [[0, 76, 0, 6.4], [-1.4, 76, 0, 6.4], [-2.4, 76, 0, 6.4], [-3.5, 76, 0, 6.4], [-1.0, 16, 0, 17]];
for (const [level = 0, far = 40, x = 0, z = 12] of views) {
  await g.run(async ([level, far, x, z]) => { const { world } = await import('/scripts/world.js'); world.game.level = level; world.camera.look(x, z, far, true); }, [level, far, x, z]);
  await g.step(30); await g.shot(`look ${level} ${far}`);
}
console.log('start took', g.took, 'ms');
await g.close();
