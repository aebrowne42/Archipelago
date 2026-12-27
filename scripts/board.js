// The ground: islands and sea floor in one piece. It is made from the heights of the hexes, softened, so that it looks grown and not built.
import * as THREE from 'three';
import { Script } from 'spritez';
import { world } from './world.js';
import { noise } from './hex.js';
import { special, shared, cloudPicture, HexMap, HEX_INK, metres } from './paint.js';

const WIDE = 64, DEEP = 64, CELL = 0.2, REACH = 1.55, OUTSIDE = -7;   // metres; how far a hex has a say; how deep it is beyond the board
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };   // 0 at a, 1 at b, softly in between

const TOP = `
  uniform sampler2D clouds; uniform float seaY, seaNow; varying vec3 bSpot; varying vec3 bPaint;
  ${HEX_INK}
  float bWet, bPuddle;
  vec3 bHue(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }`;
const COLOR = `
  vec4 bA = texture2D(clouds, bSpot.xz * 0.045), bB = texture2D(clouds, bSpot.zx * 0.19 + 0.3), bC = texture2D(clouds, bSpot.xz * 0.83);
  float bY = bSpot.y, bRag = (bB.r - 0.5) * 0.26 + (bC.g - 0.5) * 0.12;
  // The sea floor: pale sand at the top, then darker, then grey-green mud with weed
  vec3 bGround = mix(bHue(222.0, 196.0, 146.0), bHue(238.0, 218.0, 172.0), bA.g);
  bGround = mix(bGround, bHue(194.0, 170.0, 128.0), smoothstep(-0.30, -0.95, bY + bRag));
  bGround = mix(bGround, bHue(132.0, 130.0, 108.0), smoothstep(-0.95, -1.75, bY + bRag));
  bGround *= 0.80 + 0.36 * bC.r;
  float bWeed = smoothstep(0.56, 0.72, bB.g * 0.6 + bA.b * 0.5) * smoothstep(-0.22, -0.65, bY);
  bGround = mix(bGround, bHue(82.0, 104.0, 58.0) * (0.6 + bC.b), bWeed * 0.72);
  // Bits of shell and pebbles: only the finest part of a cloud picture (the picture minus itself out of focus)
  vec4 bFine = texture2D(clouds, bSpot.xz * 0.47) - texture2D(clouds, bSpot.xz * 0.47, 3.0);
  float bNear = smoothstep(46.0, 14.0, length(vViewPosition)) * smoothstep(0.35, 0.65, bA.b);      // in patches, and not from far away
  bGround *= 1.0 - smoothstep(0.10, 0.20, bFine.g) * 0.35 * bNear * smoothstep(0.25, 0.0, bY);
  bGround = mix(bGround, bHue(244.0, 236.0, 220.0), smoothstep(0.13, 0.20, bFine.b) * smoothstep(0.1, -0.1, bY) * 0.6 * bNear);
  // Grass, and stony ground on the hills
  float bGreen = bPaint.x * smoothstep(0.10, 0.27, bY + bRag * 0.7);
  vec3 bGrass = mix(bHue(104.0, 138.0, 62.0), bHue(150.0, 172.0, 84.0), bA.r) * (0.74 + 0.5 * bC.a);
  bGrass = mix(bGrass, bHue(74.0, 102.0, 54.0) * (0.7 + 0.5 * bC.r), bPaint.y * 0.8);
  bGround = mix(bGround, bGrass, bGreen);
  bGround = mix(bGround, mix(bHue(134.0, 128.0, 116.0), bHue(176.0, 168.0, 150.0), bC.g) * (0.7 + 0.5 * bB.b), smoothstep(0.42, 0.72, bPaint.z + (bC.r - 0.5) * 0.5) * 0.85);
  // What the sea has just left is dark and shiny, and dries from above
  float bOver = bY - seaY;
  bWet = smoothstep(0.55, 0.02, bOver + (bB.a - 0.5) * 0.3) * smoothstep(0.10, 0.02, bY + bRag * 0.4);
  bWet = max(bWet, smoothstep(-0.35, -1.3, bY + bRag) * 0.55);                                      // far down it never dries quite
  bGround *= mix(vec3(1.0), vec3(0.50, 0.52, 0.55), bWet);
  // Puddles that stay behind
  bPuddle = smoothstep(0.66, 0.69, texture2D(clouds, bSpot.zx * 0.16 + 0.6).a * 0.68 + texture2D(clouds, bSpot.xz * 0.53).r * 0.34) * smoothstep(-0.22, -0.5, bY) * smoothstep(0.03, 0.12, bOver);
  bGround = mix(bGround, bHue(96.0, 126.0, 122.0), bPuddle * 0.7);
  // Light that the waves throw on the floor
  float bUnder = smoothstep(0.02, -0.12, bOver);
  float bLace = 1.0 - abs(texture2D(clouds, bSpot.xz * 0.21 + vec2(seaNow * 0.013, seaNow * 0.007)).r - texture2D(clouds, bSpot.xz * 0.17 - vec2(seaNow * 0.009, -seaNow * 0.012)).g) * 2.0;
  bGround *= 1.0 + bUnder * (pow(max(bLace, 0.0), 9.0) * 0.9 - 0.1) * smoothstep(-1.3, -0.2, bOver);
  diffuseColor.rgb = bGround;
  if (bOver > -0.02) { vec4 bInk = hexInk(bSpot.xz); diffuseColor.rgb = mix(diffuseColor.rgb, bInk.rgb, bInk.a * 0.85); bWet *= 1.0 - bInk.a; }`;
const NORMAL = `
  { // Ripples in the sand, the way the water leaves them. They run along the shore and fade where they would flicker.
    float way = (texture2D(clouds, bSpot.xz * 0.021).a - 0.5) * 9.0; vec2 to = vec2(cos(way * 0.35 + 0.7), sin(way * 0.35 + 0.7));
    float wave = dot(bSpot.xz, to) * 26.0 + way * 5.0 + texture2D(clouds, bSpot.xz * 0.12).g * 7.0, calm = clamp(1.25 - fwidth(wave) * 1.1, 0.0, 1.0) * (1.0 - bUnder * 0.7);
    vec2 bump = to * cos(wave) * 0.17 * calm * smoothstep(0.12, -0.05, bSpot.y) * (1.0 - bPaint.z);
    vec2 rough = vec2(texture2D(clouds, bSpot.xz * 1.7).r - 0.5, texture2D(clouds, bSpot.xz * 1.7 + 0.37).g - 0.5) * 0.5;
    normal = normalize(mix(normal + (viewMatrix * vec4(bump.x + rough.x, 0.0, bump.y + rough.y, 0.0)).xyz, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, bPuddle));
  }`;

export default class Board extends Script {
  start() {
    world.board = this;
    shared.clouds.value = cloudPicture();
    this.nx = Math.round(WIDE / CELL); this.nz = Math.round(DEEP / CELL);
    const count = (this.nx + 1) * (this.nz + 1), g = this.shape = new THREE.BufferGeometry(), index = new Uint32Array(this.nx * this.nz * 6);
    for (const [name, size] of [['position', 3], ['normal', 3], ['paint', 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size));
    for (let j = 0, n = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const a = j * (this.nx + 1) + i, b = a + this.nx + 1; index.set([a, b, a + 1, a + 1, b, b + 1], n); n += 6; }
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
    // The sea looks up here how deep it is.
    this.floor = new THREE.DataTexture(new Float32Array(count), this.nx + 1, this.nz + 1, THREE.RedFormat, THREE.FloatType);
    this.floor.minFilter = this.floor.magFilter = THREE.LinearFilter;
    this.place = new THREE.Vector4(-WIDE / 2 - CELL / 2, -DEEP / 2 - CELL / 2, 1 / (WIDE + CELL), 1 / (DEEP + CELL));
    const material = special('board', { roughness: 0.95 }, {
      uniforms: shared, vertexTop: 'attribute vec3 paint; varying vec3 bSpot; varying vec3 bPaint;', vertex: 'bSpot = (modelMatrix * vec4(transformed, 1.0)).xyz; bPaint = paint;',
      top: TOP, color: COLOR, rough: 'roughnessFactor = mix(roughnessFactor, 0.30, bWet * 0.85 * (1.0 - bUnder)); roughnessFactor = mix(roughnessFactor, 0.07, bPuddle);', normal: NORMAL,
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.receiveShadow = this.mesh.castShadow = true;
    this.object.node.add(this.mesh);
    if (world.match) this.show(world.match);
  }

  /** Shows the land of a match. */
  show(match) {
    const same = this.match?.seed === match.seed && this.hexes;
    this.match = match;
    if (same) { this.level = Float32Array.from(match.height, (h) => Math.max(h, OUTSIDE)); for (let i = 0; i < match.grid.count; i++) this.hexes.owner(i, match.owner[i]); this.form(); return; }
    const { grid } = match, { nx, nz } = this, count = (nx + 1) * (nz + 1);
    this.level = Float32Array.from(match.height, (h) => Math.max(h, OUTSIDE));   // what is shown now. A new dike rises slowly
    this.who = new Int16Array(count * 5).fill(-1); this.say = new Float32Array(count * 5); this.bump = new Float32Array(count); this.rest = new Float32Array(count); this.sink = new Float32Array(count);
    const near = [];
    for (let j = 0, v = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v++) {
      const x = i * CELL - WIDE / 2, z = j * CELL - DEEP / 2;
      const wx = x + noise(x * 0.42, z * 0.42, 11) * 0.24, wz = z + noise(x * 0.42 + 50, z * 0.42, 12) * 0.24;   // nature has no straight lines
      const mid = grid.at(wx, wz);
      near.length = 0;
      if (mid >= 0) near.push(mid, ...grid.near[mid]); else for (const [a, b] of [[1.2, 0], [-1.2, 0], [0.6, 1.1], [-0.6, 1.1], [0.6, -1.1], [-0.6, -1.1]]) { const t = grid.at(wx + a, wz + b); if (t >= 0 && !near.includes(t)) near.push(t); }
      let sum = 0, n = 0;
      for (const t of near) {
        const d = Math.hypot(grid.x[t] - wx, grid.z[t] - wz) / REACH;
        if (d >= 1 || n === 5) continue;
        const w = (1 - d * d) ** 3 * (match.kind[t] === 'sea' || match.kind[t] === 'rock' ? 1 : 2.6);   // land is flat right to its edge, so that houses can stand there
        this.who[v * 5 + n] = t; this.say[v * 5 + n++] = w; sum += w;
      }
      // What lies outside the board pulls down with the weight that is missing
      const full = Math.max(sum, 0.3);
      for (let k = 0; k < n; k++) this.say[v * 5 + k] /= full;
      this.rest[v] = 1 - sum / full;
      this.bump[v] = noise(x * 0.9, z * 0.9, 21) * 0.05 + noise(x * 2.3, z * 2.3, 22) * 0.022;
      this.sink[v] = smooth(5, 0, grid.reach - Math.hypot(x, z) + noise(x * 0.23, z * 0.23, 23) * 3.4) * 4;   // toward the edge of the board it gets really deep
    }
    this.hexes = new HexMap(grid);
    for (let i = 0; i < grid.count; i++) this.hexes.owner(i, match.owner[i]);
    this.form();
  }

  /** Works out all points again. Takes two milliseconds, so it can also be done while a dike rises. */
  form() {
    const { nx, nz, who, say, rest, bump, sink, level, match } = this, { position, normal, paint } = this.shape.attributes, floor = this.floor.image.data, P = position.array, N = normal.array, C = paint.array;
    const kinds = match.kind.map((k) => (k === 'grass' || k === 'wood' || k === 'hill' ? [1, k === 'wood' ? 1 : 0, k === 'hill' ? 1 : 0] : [0, 0, k === 'rock' ? 0.55 : 0]));
    for (let j = 0, v = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v++) {
      let h = rest[v] * OUTSIDE, a = 0, b = 0, c = 0;
      for (let k = v * 5; k < v * 5 + 5 && who[k] >= 0; k++) { const t = who[k], w = say[k], q = kinds[t]; h += level[t] * w; a += q[0] * w; b += q[1] * w; c += q[2] * w; }
      if (h < -3.5) h -= sink[v] * Math.min(1, (-3.5 - h) / 0.9);
      const y = metres(h) + bump[v] * (h > 0.3 ? 0.55 : 1);
      P[v * 3] = i * CELL - WIDE / 2; P[v * 3 + 1] = floor[v] = y; P[v * 3 + 2] = j * CELL - DEEP / 2;
      C[v * 3] = a; C[v * 3 + 1] = b; C[v * 3 + 2] = c;
    }
    for (let j = 0, v = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v++) {
      const x = floor[i ? v - 1 : v] - floor[i < nx ? v + 1 : v], z = floor[j ? v - nx - 1 : v] - floor[j < nz ? v + nx + 1 : v], k = 1 / Math.hypot(x, CELL * 2, z);
      N[v * 3] = x * k; N[v * 3 + 1] = CELL * 2 * k; N[v * 3 + 2] = z * k;
    }
    for (const a of [position, normal, paint, this.floor]) a.needsUpdate = true;
  }

  /** The height of the ground in metres, as it is drawn. */
  heightAt(x, z) {
    const u = Math.min(this.nx - 1e-3, Math.max(0, (x + WIDE / 2) / CELL)), v = Math.min(this.nz - 1e-3, Math.max(0, (z + DEEP / 2) / CELL)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, f = this.floor.image.data, n = j * (this.nx + 1) + i, m = n + this.nx + 1;
    return (f[n] * (1 - s) + f[n + 1] * s) * (1 - t) + (f[m] * (1 - s) + f[m + 1] * s) * t;
  }

  /** Where a line from the eye hits the ground or the sea. */
  hit(from, way, sea = shared.seaY.value) {
    let t = Math.max(0, (from.y - 1.6) / -way.y);
    if (!(way.y < -0.01)) return null;
    for (let k = 0; k < 400; k++, t += 0.12) { const x = from.x + way.x * t, y = from.y + way.y * t, z = from.z + way.z * t; if (y <= Math.max(sea, this.heightAt(x, z))) return { x, y, z }; }
    return null;
  }

  update(dt) {
    if (!this.match) return;
    let moved = false;
    for (let i = 0; i < this.level.length; i++) this.hexes.owner(i, this.match.owner[i]);
    for (let i = 0; i < this.level.length; i++) { const goal = this.match.height[i]; if (goal > this.level[i] + 0.004 && goal > 0) { this.level[i] = Math.min(goal, this.level[i] + dt * 2.2); moved = true; } }
    if (moved) this.form();
  }
}
