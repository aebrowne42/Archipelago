// Tools for materials: how Spritez' own material is taught something extra (GLSL, the language of the graphics card),
// a picture with random clouds, and the hexagon lines that the ground and the sea both draw.
import * as THREE from 'three';
import { STEP } from './numbers.js';

const proto = THREE.MeshStandardMaterial.prototype;
/** A material with extra code. `name` has to be different for every kind. All names in the code begin with a word of their own, so that nothing gets mixed up. */
export function special(name, options, { uniforms = {}, vertexTop = '', vertexStart = '', vertex = '', top = '', color = '', rough = '', normal = '', glow = '', end = '' }) {
  const material = new THREE.MeshStandardMaterial(options);
  material.onBeforeCompile = function (shader, renderer) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${vertexTop}\nvoid main() {`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexStart}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${top}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`)
      .replace('#include <opaque_fragment>', `${end}\n#include <opaque_fragment>`);
    proto.onBeforeCompile.call(this, shader, renderer);   // what Spritez itself does with every material
  };
  material.customProgramCacheKey = function () { return `${name} ${proto.customProgramCacheKey.call(this)}`; };
  return material;
}

/** A picture of soft random clouds that fits together at the edges: four different ones, in red, green, blue and alpha. */
let clouds = null;
export function cloudPicture(size = 256) {
  if (clouds) return clouds;
  const data = new Uint8Array(size * size * 4);
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(size * size);
    for (let f = 4, v = 1; f <= 64; f *= 2, v *= 0.55) {
      const dots = Float32Array.from({ length: f * f }, () => Math.random());
      for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
        const u = x / size * f, w = y / size * f, a = Math.floor(u), b = Math.floor(w), s = u - a, t = w - b, p = s * s * (3 - 2 * s), q = t * t * (3 - 2 * t), d = (m, n) => dots[((n % f) * f) + (m % f)];
        sum[i] += v * ((d(a, b) * (1 - p) + d(a + 1, b) * p) * (1 - q) + (d(a, b + 1) * (1 - p) + d(a + 1, b + 1) * p) * q);
      }
    }
    let low = Infinity, high = -Infinity;
    for (const n of sum) { low = Math.min(low, n); high = Math.max(high, n); }
    sum.forEach((n, i) => { data[i * 4 + c] = (n - low) / (high - low) * 255; });
  }
  clouds = new THREE.DataTexture(data, size, size);
  clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping;
  clouds.magFilter = THREE.LinearFilter; clouds.minFilter = THREE.LinearMipmapLinearFilter;
  clouds.generateMipmaps = true; clouds.anisotropy = 4; clouds.needsUpdate = true;
  return clouds;
}

const color = (c) => ({ value: new THREE.Color(c) });
/** Values that the ground, the sea and things that stand in the water look at together. */
export const shared = {
  seaY: { value: 0 }, seaNow: { value: 0 }, clouds: { value: null }, night: { value: 0 },      // night: 0 by day, 1 in the middle of the night
  hexMap: { value: null }, hexAt: { value: new THREE.Vector4() }, hexLines: { value: 0 },
  hexTeam: { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, hexGood: color('#ffe9a8'), hexBad: color('#ff3b2a'), hexPoint: color('#ffffff'),
};
/** Everybody gets their colours: nobody, and then the three sides of this match (see meet() in bits.js). */
export const dress = (folk) => folk.forEach((who, i) => shared.hexTeam.value[i].set(who.color));

/** Keeps for every hex what has to be drawn on it: whose it is, and whether it lights up. */
export class HexMap {
  constructor(grid) {
    this.grid = grid;
    this.q0 = Math.min(...grid.q); this.r0 = Math.min(...grid.r);
    this.w = Math.max(...grid.q) - this.q0 + 1; this.h = Math.max(...grid.r) - this.r0 + 1;
    this.data = new Uint8Array(this.w * this.h * 4);
    this.texture = new THREE.DataTexture(this.data, this.w, this.h);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.texture.needsUpdate = true;
    shared.hexMap.value?.dispose();
    shared.hexMap.value = this.texture;
    shared.hexAt.value.set(this.q0, this.r0, this.w, this.h);
  }
  set(i, channel, value) {
    const n = ((this.grid.r[i] - this.r0) * this.w + this.grid.q[i] - this.q0) * 4 + channel;
    if (this.data[n] !== value) { this.data[n] = value; this.texture.needsUpdate = true; }
  }
  /** Whose hex is it? 0 nobody, or one of the three sides. */
  owner(i, side) { this.set(i, 0, side * 60); }
  /** Light it up: 'good', 'bad', 'point' or nothing. */
  light(i, how = '', strength = 1) { this.set(i, 1, { good: 60, bad: 120, point: 180 }[how] ?? 0); this.set(i, 2, how ? strength * 255 : 0); }
  dark() { for (let i = 0; i < this.grid.count; i++) this.light(i); }
}

/** Draws borders, lines and lit hexes. vec4 hexInk(place, fade): a colour and how much of it. */
export const HEX_INK = `
  uniform sampler2D hexMap; uniform vec4 hexAt; uniform float hexLines; uniform vec3 hexTeam[4], hexGood, hexBad, hexPoint;
  vec4 hexRead(vec2 k) { vec2 c = k - hexAt.xy; if (c.x < 0.0 || c.y < 0.0 || c.x >= hexAt.z || c.y >= hexAt.w) return vec4(0.0); return texelFetch(hexMap, ivec2(c + 0.5), 0) * 255.0; }
  vec4 hexInk(vec2 p) {
    float r = p.y / 1.5, q = p.x / 1.7320508 - r * 0.5;
    vec3 c = vec3(q, r, -q - r), k = floor(c + 0.5), d = abs(k - c);
    if (d.x > d.y && d.x > d.z) k.x = -k.y - k.z; else if (d.y > d.z) k.y = -k.x - k.z;
    vec2 o = p - vec2(1.7320508 * (k.x + k.y * 0.5), 1.5 * k.y);
    vec3 side = vec3(o.x, o.x * 0.5 + o.y * 0.8660254, o.x * 0.5 - o.y * 0.8660254), a = abs(side);
    vec2 to = a.x > a.y && a.x > a.z ? vec2(sign(side.x), 0.0) : a.y > a.z ? vec2(0.0, sign(side.y)) : vec2(1.0, -1.0) * sign(side.z);
    float edge = 0.8660254 - max(a.x, max(a.y, a.z)), soft = max(length(fwidth(p)) * 0.8, 0.006);
    vec4 here = hexRead(k.xy), next = hexRead(k.xy + to);
    vec4 ink = vec4(1.0, 1.0, 1.0, 0.0);
    ink.a = hexLines * 0.34 * (1.0 - smoothstep(0.012, 0.012 + soft * 1.5, edge));
    if (here.r > 30.0 && here.r != next.r) {   // the border of somebody's land
      float band = 1.0 - smoothstep(0.045, 0.045 + soft, edge), glow = pow(max(0.0, 1.0 - edge / 0.36), 2.0) * 0.30;
      ink = vec4(hexTeam[int(here.r / 60.0 + 0.5)], max(band * 0.85, glow));
    }
    if (here.g > 30.0) {
      vec3 hue = here.g > 150.0 ? hexPoint : here.g > 90.0 ? hexBad : hexGood; float s = here.b / 255.0;
      float line = 1.0 - smoothstep(0.05, 0.05 + soft, edge), fill = (0.16 + 0.32 * pow(max(0.0, 1.0 - edge / 0.55), 2.0)) * s;
      ink = mix(ink, vec4(hue, max(line * s, fill)), max(line * s, fill * 1.4));
    }
    return ink;
  }`;

/** From a level of the sea floor to a height in metres. */
export const metres = (level) => level * STEP;
