// A box of building blocks: boxes, poles, roofs and balls are put together into one shape with colours of its own.
// Everything in the game that is not land or sea is made with it, see models.js.
import * as THREE from 'three';
import { makeDice } from './hex.js';
import { special, shared } from './paint.js';

const spot = new THREE.Vector3(), turned = new THREE.Quaternion(), size = new THREE.Vector3(), matrix = new THREE.Matrix4(), hue = new THREE.Color();
const shapes = new Map(), once = (name, make) => { if (!shapes.has(name)) { const g = make(); shapes.set(name, g.index ? g.toNonIndexed() : g); } return shapes.get(name); };
const rad = (d) => d * Math.PI / 180;

/** The shape of a gable: a triangle, pulled long along x. */
function wedge() {
  const a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0.5, 0, -0.5], d = [-0.5, 0, -0.5], e = [-0.5, 1, 0], f = [0.5, 1, 0], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, f, a, f, e, c, d, e, c, e, f, b, c, f, d, a, e, a, d, c, a, c, b].flat(), 3));
  return g;
}

export class Kit {
  constructor(seed = 1) { this.points = []; this.colors = []; this.team = []; this.dice = makeDice(seed); }

  /**
   * Adds a piece. `at` is where the middle of its underside goes, `turn` are degrees around x, y and z.
   * team 1: takes the colour of whoever owns it. wild: moves the corners a little (0.1 is a lot). glow: shines by itself.
   */
  add(shape, [w, h, d], color, at = [0, 0, 0], turn = [0, 0, 0], { team = 0, wild = 0, glow = 0, low = 0.74 } = {}) {
    const from = shape.attributes.position;
    turned.setFromEuler(new THREE.Euler(rad(turn[0]), rad(turn[1]), rad(turn[2]), 'YXZ'));
    matrix.compose(spot.fromArray(at), turned, size.set(w, h, d));
    let tone = 1;
    for (let i = 0; i < from.count; i++) {
      spot.fromBufferAttribute(from, i);
      if (wild) { const [x, y, z] = [spot.x, spot.y, spot.z].map((n) => Math.round(n * 50)), n = (k) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72 + k * 9.7 + at[0] * 31 + at[2] * 17) * 43758.5; return s - Math.floor(s) - 0.5; }; spot.x += n(1) * wild / w; spot.y += n(2) * wild / h; spot.z += n(3) * wild / d; }
      spot.applyMatrix4(matrix);
      if (i % 6 === 0) tone = 0.93 + this.dice() * 0.14;                       // no two boards are quite the same
      const shade = glow ? 1 + glow * 3 : tone * (low + (1 - low) * Math.min(1, Math.max(0, spot.y / 0.4)));   // darker near the ground
      hue.set(color).multiplyScalar(shade);
      this.points.push(spot.x, spot.y, spot.z); this.colors.push(hue.r, hue.g, hue.b); this.team.push(team ? shade : 0);
    }
    return this;
  }
  box(w, h, d, color, at, turn, more) { return this.add(once('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), [w, h, d], color, at, turn, more); }
  /** A round post: thick at the bottom, `top` times as thick at the top. */
  tube(r, h, color, at, turn, { top = 1, sides = 8, ...more } = {}) { return this.add(once(`tube ${top} ${sides}`, () => new THREE.CylinderGeometry(top, 1, 1, sides).translate(0, 0.5, 0)), [r, h, r], color, at, turn, more); }
  ball(r, color, at, { flat = 1, fine = 1, ...more } = {}) { return this.add(once(`ball ${fine}`, () => new THREE.IcosahedronGeometry(1, fine)), [r, r * flat, r], color, at, [0, 0, 0], more); }
  gable(w, h, d, color, at, turn, more) { return this.add(once('wedge', wedge), [w, h, d], color, at, turn, more); }
  ring(r, thick, color, at, turn, { arc = 360, sides = 18, ...more } = {}) { return this.add(once(`ring ${thick / r} ${arc}`, () => new THREE.TorusGeometry(1, thick / r, 6, sides, rad(arc))), [r, r, r], color, at, turn, more); }
  /** A pole from one place to another. */
  beam(from, to, thick, color, { sides = 5, top = 1, ...more } = {}) {
    const a = new THREE.Vector3(...from), way = new THREE.Vector3(...to).sub(a), far = way.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(far)), 'YXZ');
    return this.tube(thick, far, color, from, [e.x, e.y, e.z].map((n) => n * 180 / Math.PI), { sides, top, ...more });
  }
  /** A thick roof of reed: two slabs that lean against each other, along x. `over` is how far it hangs over the walls. */
  roof(w, d, h, y, color, { over = 0.09, thick = 0.07, at = [0, 0], turn = 0, ridge = '#7d6335', ...more } = {}) {
    const half = d / 2, lean = Math.atan2(h, half), long = Math.hypot(h, half) + over + thick * 0.3, c = Math.cos(rad(turn)), s = Math.sin(rad(turn)), place = (x, up, z) => [at[0] + x * c + z * s, up, at[1] - x * s + z * c];
    for (const k of [1, -1]) {
      const z = k * (half + over * Math.cos(lean)) / 2, up = y + (h - over * Math.sin(lean)) / 2;
      this.add(once('slab', () => new THREE.BoxGeometry(1, 1, 1)), [w + over * 2, thick, long], color, place(0, up + thick * 0.4, z), [k * lean * 180 / Math.PI, turn, 0], { wild: 0.018, ...more });
    }
    return this.add(once('slab', () => new THREE.BoxGeometry(1, 1, 1)), [w + over * 2 + 0.03, thick * 1.1, thick * 1.9], ridge, place(0, y + h + thick * 0.55, 0), [0, turn, 0], { wild: 0.015 });
  }
  /** Turns what is there so far, and moves it. Good for building something from the same piece several times. */
  move(x, y, z, turn = 0) { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)), p = this.points; for (let i = 0; i < p.length; i += 3) { const a = p[i], b = p[i + 2]; p[i] = a * c + b * s + x; p[i + 1] += y; p[i + 2] = b * c - a * s + z; } return this; }
  /** Puts another kit in, somewhere else. */
  with(kit, x = 0, y = 0, z = 0, turn = 0, scale = 1) {
    const c = Math.cos(rad(turn)) * scale, s = Math.sin(rad(turn)) * scale, p = kit.points;
    for (let i = 0; i < p.length; i += 3) this.points.push(p[i] * c + p[i + 2] * s + x, p[i + 1] * scale + y, p[i + 2] * c - p[i] * s + z);
    for (const n of kit.colors) this.colors.push(n);
    for (const n of kit.team) this.team.push(n);
    return this;
  }

  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('team', new THREE.Float32BufferAttribute(this.team, 1));
    g.computeVertexNormals();
    return g;
  }
}

const made = new Map();
/** Many copies of one shape, drawn all at once. Every frame: begin(), put() for each copy, end(). */
export class Herd {
  constructor(parent, shape, max, options = {}) {
    const g = shape.clone();
    this.max = max; this.n = 0;
    this.whose = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);      // whose it is, and how bright it flashes
    g.setAttribute('whose', this.whose);
    this.mesh = new THREE.InstancedMesh(g, stuff(0, { many: true, ...options }), max);
    this.mesh.count = 0; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.raycast = () => {};
    parent.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(matrix, side = 0, flash = 0) {
    if (this.n >= this.max) return;
    matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.whose.array[this.n * 2] = side; this.whose.array[this.n * 2 + 1] = flash;
    this.n++;
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = this.whose.needsUpdate = true; }
}

/** The material for all of them. `side` says whose colour the team parts get. With `many`, every copy knows that itself. */
export function stuff(side = 0, { many = false, wind = 0 } = {}) {
  const name = `${side} ${many} ${wind}`;
  if (made.has(name)) return made.get(name);
  const material = special(`stuff ${many} ${wind}`, { vertexColors: true, roughness: 0.82 }, {
    uniforms: { clouds: shared.clouds, seaY: shared.seaY, seaNow: shared.seaNow, night: shared.night, hexTeam: shared.hexTeam, kitSide: { value: side } },
    vertexTop: `attribute float team; ${many ? 'attribute vec2 whose; varying vec2 kOwn;' : ''} varying float kTeam; varying vec3 kSpot; uniform float seaNow;`,
    vertexStart: wind ? `{ float b = max(0.0, transformed.y); vec3 at = instanceMatrix[3].xyz;   // trees sway a little, each in its own time
      transformed.x += (sin(seaNow * 1.7 + at.x * 1.3 + at.z) * 0.035 + sin(seaNow * 3.9 + at.x * 3.0) * 0.012) * b * b; }` : '',
    vertex: `{ vec4 k = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        k = instanceMatrix * k;
      #endif
      kSpot = (modelMatrix * k).xyz; kTeam = team; ${many ? 'kOwn = whose;' : ''} }`,
    top: `uniform sampler2D clouds; uniform float seaY, kitSide, night; uniform vec3 hexTeam[4]; varying float kTeam; varying vec3 kSpot; ${many ? 'varying vec2 kOwn;' : ''}`,
    color: `float kSide = ${many ? 'kOwn.x' : 'kitSide'};
      vec3 kCloth = hexTeam[int(kSide + 0.5)];
      diffuseColor.rgb = mix(diffuseColor.rgb, kCloth * max(kTeam, 0.6), step(0.01, kTeam));
      diffuseColor.rgb *= 0.86 + 0.28 * texture2D(clouds, kSpot.xy * 0.9 + kSpot.zy * 0.7).r;
      float kWet = smoothstep(0.34, 0.02, kSpot.y - seaY) * smoothstep(0.16, 0.0, kSpot.y);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.60, 0.62), kWet);
      ${many ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.92, 0.85), kOwn.y);' : ''}`,
    rough: 'roughnessFactor = mix(roughnessFactor, 0.35, kWet);',
    glow: 'totalEmissiveRadiance += vColor.rgb * smoothstep(1.05, 1.35, max(vColor.r, max(vColor.g, vColor.b))) * night * 1.6;',      // windows, lamps and pearls are brighter than any paint
  });
  made.set(name, material);
  return material;
}
