// Dust, smoke, spray, sparks: small soft clouds that fly for a moment and are gone.
import * as THREE from 'three';
import { Script } from 'spritez';
import { world } from './world.js';
import { shared } from './paint.js';

const MAX = 900;
const r = (a, b = -a) => a + Math.random() * (b - a);
// size: from, to. up: how fast it rises. fall: how quickly it drops. drag: how quickly it slows down. wind: how much it is carried along.
const KINDS = {
  dust: { color: '#d8c39a', alpha: 0.55, size: [0.16, 0.6], life: 0.9, wide: 1.1, up: 0.55, drag: 2.6 },
  smoke: { color: '#cfcac0', alpha: 0.2, size: [0.07, 0.46], life: 3.2, wide: 0.08, up: 0.42, drag: 0.3, wind: 0.32 },
  soot: { color: '#4a443e', alpha: 0.55, size: [0.16, 0.85], life: 2.4, wide: 0.2, up: 0.75, drag: 0.4, wind: 0.4 },
  fire: { color: '#ff9a3c', alpha: 0.9, size: [0.17, 0.03], life: 0.6, wide: 0.2, up: 1.1, drag: 0.8, glow: 2.2 },
  spray: { color: '#ffffff', alpha: 0.55, size: [0.03, 0.075], life: 0.7, wide: 1.1, up: 2.1, fall: 5.5, drag: 0.6 },
  foam: { color: '#ffffff', alpha: 0.4, size: [0.2, 0.75], life: 1.6, wide: 0.5, up: 0, drag: 1.4 },
  wake: { color: '#bfe3e8', alpha: 0.2, size: [0.04, 0.13], life: 1.6, wide: 0.14, up: 0, drag: 1.2 },      // behind boats and ships
  spark: { color: '#ffe2a0', alpha: 1, size: [0.05, 0.01], life: 0.28, wide: 2.4, up: 1.5, fall: 5, glow: 3 },
  glint: { color: '#fff6d8', alpha: 1, size: [0.13, 0.02], life: 0.6, wide: 0.1, up: 0.25, glow: 2.4 },
  joy: { color: '#ffd873', alpha: 1, size: [0.07, 0.03], life: 1.1, wide: 1.5, up: 2.4, fall: 3.4, drag: 0.8, glow: 1.4 },
};

export default class Puffs extends Script {
  start() {
    world.puffs = this;
    this.list = [];
    const g = this.shape = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['tint', 4], ['wide', 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX * size), size));
    g.setDrawRange(0, 0);
    this.light = { value: 1 };     // how bright the day is (see sun.js)
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { clouds: shared.clouds, high: { value: 900 }, light: this.light },
      vertexShader: 'attribute vec4 tint; attribute float wide; varying vec4 vTint; varying float vSeed; uniform float high; void main() { vTint = tint; vSeed = fract(position.x * 7.3 + position.z * 3.1); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = wide * high * projectionMatrix[1][1] / -p.z; }',
      fragmentShader: 'uniform sampler2D clouds; uniform float light; varying vec4 vTint; varying float vSeed; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float d = dot(p, p); if (d > 1.0) discard; float n = texture2D(clouds, gl_PointCoord * 0.3 + vSeed).r; float a = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.7) * vTint.a; gl_FragColor = vec4(vTint.rgb * light * (0.8 + 0.3 * n), a); }',
    });
    this.high = material.uniforms.high;
    this.mesh = new THREE.Points(g, material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
    this.object.node.add(this.mesh);
  }

  /** A few clouds of one kind. `spread` is how far around the place they begin. */
  add(kind, x, y, z, many = 1, spread = 0.1, scale = 1) {
    const k = KINDS[kind];
    for (let i = 0; i < many && this.list.length < MAX; i++) {
      const a = Math.random() * 6.283, w = Math.sqrt(Math.random()), c = new THREE.Color(k.color);
      this.list.push({ k, c, scale: scale * r(0.75, 1.25), age: 0, life: k.life * r(0.7, 1.3), x: x + Math.cos(a) * w * spread, y: y + r(0, spread * 0.4), z: z + Math.sin(a) * w * spread, vx: Math.cos(a) * w * k.wide, vy: k.up * r(0.6, 1.3), vz: Math.sin(a) * w * k.wide });
    }
  }
  clear() { this.list.length = 0; }

  update(dt) {
    const { position, tint, wide } = this.shape.attributes, P = position.array, T = tint.array, W = wide.array;
    this.high.value = innerHeight * 0.5 * Math.min(2, devicePixelRatio || 1) * 2;
    this.list = this.list.filter((p) => (p.age += dt) < p.life);
    this.list.forEach((p, i) => {
      const { k } = p, t = p.age / p.life, slow = Math.exp(-(k.drag ?? 0) * dt);
      p.vx = p.vx * slow + (k.wind ?? 0) * dt; p.vz *= slow; p.vy = p.vy * slow - (k.fall ?? 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z;
      const g = k.glow ? k.glow / Math.max(0.3, this.light.value) : 1;
      T[i * 4] = p.c.r * g; T[i * 4 + 1] = p.c.g * g; T[i * 4 + 2] = p.c.b * g; T[i * 4 + 3] = k.alpha * Math.min(1, t * 9) * (1 - t) ** 0.8;
      W[i] = (k.size[0] + (k.size[1] - k.size[0]) * Math.sqrt(t)) * p.scale;
    });
    this.shape.setDrawRange(0, this.list.length);
    position.needsUpdate = tint.needsUpdate = wide.needsUpdate = true;
  }
}
