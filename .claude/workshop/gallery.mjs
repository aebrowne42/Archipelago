// Puts all models in rows and takes a picture: node gallery.mjs [names, separated by commas] [side]
import { game } from './play.mjs';
const g = await game({ width: 1600, height: 900 }), only = process.argv[2]?.split(',');
await g.run(async ([only, side]) => {
  const { world } = await import('/scripts/world.js'), { MODELS, model } = await import('/scripts/models.js'), { stuff } = await import('/scripts/kit.js');
  world.game.level = -0.2; const names = only ?? Object.keys(MODELS), cols = only ? Math.min(4, names.length) : 8, gap = only ? 2 : 2.1;
  const floor = new T.Mesh(new T.BoxGeometry(60, 0.2, 40), new T.MeshStandardMaterial({ color: '#8fa65a', roughness: 1 })); floor.position.y = 9.9; floor.receiveShadow = true; S.scene.three.add(floor);
  names.forEach((n, i) => { const m = new T.Mesh(model(n), stuff(side)); m.position.set((i % cols - (cols - 1) / 2) * gap, 10, (Math.floor(i / cols) - (Math.ceil(names.length / cols) - 1) / 2) * gap); m.castShadow = m.receiveShadow = true; S.scene.three.add(m); });
  world.camera.lateUpdate = function () { const far = only ? 7 + Math.ceil(names.length / cols) * 1.6 : 19; this.object.position.set(0, 10 + far * 0.72, far * 0.78 + 0.3); this.object.rotation.set(-43, 0, 0); };
  console.log(names.map((n) => `${n} ${model(n).attributes.position.count / 3}`).join(', '));
}, [only, Number(process.argv[3] ?? 1)]);
await g.step(40); await g.shot(only ? 'gallery some' : 'gallery');
console.log(g.log.filter((l) => l.startsWith('log')).join('\n'));
await g.close();
