// Takes a small picture of every building and soldier for the build bar, and the portraits of the characters: node make-pictures.mjs [faces|bar]
// Run it again when a model, a colour or a face (faces.js) has changed. They go to assets/pictures. Whatever has cloth in the colour of its owner is there once for
// every character: in the folder itself in orange, and in a folder with the name of the character in the colour of that one.
import fs from 'node:fs'; import path from 'node:path'; import { game } from './play.mjs';
const out = process.env.OUT ?? path.resolve(import.meta.dirname, '../../assets/pictures'), [only = ''] = process.argv.slice(2);
const g = await game({ width: 400, height: 300 });
const list = await g.run(async (only) => {
  const { MODELS, model } = await import('/scripts/models.js'), { Kit } = await import('/scripts/kit.js'), { CHARACTERS } = await import('/scripts/numbers.js'), { FACES } = await import('/.claude/workshop/faces.js');
  const size = 192, renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); renderer.setSize(size * 2, size * 2); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 30), sun = new T.DirectionalLight('#fff0d8', 3.4); sun.position.set(-3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); sun.shadow.normalBias = 0.02; scene.add(sun, new T.HemisphereLight('#dfeeff', '#9a8a68', 1.7));
  const small = document.createElement('canvas'); small.width = small.height = size; const pen = small.getContext('2d'), result = {};
  /** One picture for everybody, or one for each character when there is cloth in their colour. These are the names in DYED in bits.js */
  const DYED = ['cottage', 'field', 'sawpit', 'racks', 'yard', 'tower', 'shrine', 'light', 'folk', 'spears', 'bows', 'stilts'];
  const shoot = (name, shape, options) => { for (const [k, { color }] of Object.entries(CHARACTERS)) if (k === 'holm' || DYED.includes(name)) take(k === 'holm' ? name : `${k}/${name}`, shape, color, options); };
  const take = (name, shape, color, { turn = 26, room = 1.04, from = [0, 5, 6.6], frame } = {}) => {
    const cloth = new T.Color(color), s = shape.clone(), c = s.attributes.color, t = s.attributes.team; for (let i = 0; i < c.count; i++) if (t.getX(i) > 0) c.setXYZ(i, cloth.r * t.getX(i), cloth.g * t.getX(i), cloth.b * t.getX(i));
    const mesh = new T.Mesh(s, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })); mesh.castShadow = mesh.receiveShadow = true; mesh.rotation.y = turn * Math.PI / 180; scene.add(mesh); mesh.updateMatrixWorld();
    const box = new T.Box3().setFromObject(mesh), mid = frame ? new T.Vector3(0, frame[0], 0) : box.getCenter(new T.Vector3()); eye.position.copy(mid).add(new T.Vector3(...from)); eye.lookAt(mid); eye.updateMatrixWorld();
    // Fit it into the picture
    let l = 9, r = -9, b = 9, u = -9; const p = new T.Vector3(), pos = s.attributes.position, view = eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(view); l = Math.min(l, p.x); r = Math.max(r, p.x); b = Math.min(b, p.y); u = Math.max(u, p.y); }
    const half = frame ? frame[1] : Math.max(r - l, u - b) / 2 * room, x = frame ? 0 : (l + r) / 2, y = frame ? 0 : (b + u) / 2; Object.assign(eye, { left: x - half, right: x + half, top: y + half, bottom: y - half }); eye.updateProjectionMatrix();
    renderer.render(scene, eye); pen.clearRect(0, 0, size, size); pen.imageSmoothingQuality = 'high'; pen.drawImage(renderer.domElement, 0, 0, size, size); result[name] = small.toDataURL('image/webp', 0.9); scene.remove(mesh);
  };
  if (only !== 'bar') for (const [k, face] of Object.entries(FACES)) take(`faces/${k}`, face().done(), CHARACTERS[k].color, { turn: 0, from: [0.9, 1.1, 6.6], frame: [0.21, 0.72] });
  if (only === 'faces') return result;
  for (const n of ['cottage', 'field', 'sawpit', 'racks', 'yard', 'tower', 'shrine', 'hall']) shoot(n, model(n));
  shoot('light', model('light3'));
  const dike = new Kit(3); dike.tube(0.95, 0.24, '#8fa65a', [0, 0, 0], [0, 0, 0], { sides: 6, low: 0.95 }).tube(0.99, 0.12, '#cdb383', [0, -0.02, 0], [0, 0, 0], { sides: 6, low: 0.95 }); for (const a of [-60, 0, 60]) { const p = MODELS.piles(); p.points.forEach((n, i) => { if (i % 3 === 1 && n < -0.2) p.points[i] = -0.2; }); const k = new Kit(1).with(p, 0, 0.08, 0.84); dike.with(k, 0, 0, 0, a); } shoot('dike', dike.done(), { turn: 0 });
  // Bodies are put together the way crowd.js does it
  const man = (trunk, legs, arm, at, hip) => { const k = new Kit(1); k.with(MODELS[trunk](), 0, hip, 0); for (const s of [-1, 1]) k.with(MODELS[legs](), s * 0.05, hip, 0.02 * s); if (arm) k.with(MODELS[arm](), at[0], hip + 0.14, at[1]); return k.done(); };
  shoot('spears', man('spearman', 'leg', 'armspear', [0.105, 0.02], 0.17), { turn: 18 }); shoot('bows', man('bowman', 'leg', 'armbow', [-0.09, 0.04], 0.17), { turn: -52 }); shoot('stilts', man('stilter', 'stilt', 'armstilt', [0.105, 0.02], 0.62), { turn: 18 }); shoot('folk', man('folk', 'leg', '', null, 0.17), { turn: 14 });
  const crab = MODELS.crab(); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) - 1; crab.with(MODELS.crableg(), s * 0.24, 0.2, k * 0.17 - 0.04, (s > 0 ? 0 : 180) - k * 20 * s); } const claw = MODELS.crabclaw(), other = MODELS.crabclaw(); for (let i = 0; i < other.points.length; i += 9) for (let k = 0; k < 3; k++) { [other.points[i + k], other.points[i + 6 + k]] = [other.points[i + 6 + k], other.points[i + k]]; } other.points.forEach((n, i) => { if (i % 3 === 0) other.points[i] = -n; }); crab.with(claw, 0.26, 0.24, 0.16).with(other, -0.26, 0.24, 0.16); shoot('crab', crab.done(), { turn: 12 });
  for (const n of ['grove', 'spring', 'stones', 'chest', 'wreck']) shoot(n, model(n));
  return result;
}, only);
let sum = 0; for (const [name, url] of Object.entries(list)) { const data = Buffer.from(url.split(',')[1], 'base64'); fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true }); fs.writeFileSync(path.join(out, `${name}.webp`), data); sum += data.length; }
console.log(`${Object.keys(list).length} pictures, ${(sum / 1024).toFixed(0)} KB`); await g.close();
