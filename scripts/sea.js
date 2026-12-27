// The sea. One flat sheet that goes up and down with the tide. It looks up in the ground how deep it is everywhere, and gets its colour and foam from that.
import * as THREE from 'three';
import { Script } from 'spritez';
import { world } from './world.js';
import { special, shared, HEX_INK, metres } from './paint.js';

/** Small waves in all directions, as bumps, that fit together at the edges. */
function ripplePicture(n = 256) {
  const h = new Float32Array(n * n), data = new Uint8Array(n * n * 4);
  for (let w = 0; w < 42; w++) {
    const f = 2 + Math.floor(Math.random() ** 1.5 * 20), a = Math.random() * 6.283, kx = Math.round(Math.cos(a) * f), kz = Math.round(Math.sin(a) * f), k = Math.hypot(kx, kz) || 1, phase = Math.random() * 6.283, tall = 1 / k ** 1.25;
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) h[i] += tall * (1 - Math.abs(Math.sin((kx * x + kz * y) / n * 6.28318 + phase))) ** 1.5;
  }
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    data[i * 4] = 128 + 127 * Math.max(-1, Math.min(1, (at(x - 1, y) - at(x + 1, y)) * 2.4)); data[i * 4 + 1] = 128 + 127 * Math.max(-1, Math.min(1, (at(x, y - 1) - at(x, y + 1)) * 2.4));
    data[i * 4 + 2] = Math.min(255, h[i] * 36); data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

const TOP = `
  uniform sampler2D clouds, seaFloor, seaRipples; uniform vec4 seaPlace; uniform float seaY, seaNow, seaWild; uniform vec3 seaPale, seaMiddle, seaDeep; varying vec3 sSpot;
  ${HEX_INK}
  float sDepth, sFoam; vec3 sBend;
  void sRead() {
    vec2 at = sSpot.xz; float t = seaNow;
    sDepth = sSpot.y - texture2D(seaFloor, clamp((at - seaPlace.xy) * seaPlace.zw, 0.0, 1.0)).r;
    vec3 a = texture2D(seaRipples, at * 0.17 + vec2(t * 0.011, t * 0.017)).rgb, b = texture2D(seaRipples, at.yx * vec2(0.37, -0.37) + vec2(t * 0.021, -t * 0.013)).rgb, c = texture2D(seaRipples, at * 0.045 - vec2(t * 0.006, t * 0.004)).rgb;
    vec2 n = (a.xy - 0.5) * 0.9 + (b.xy - 0.5) * 0.55 + (c.xy - 0.5) * 0.9;
    float far = 1.0 / (1.0 + length(vViewPosition) * 0.012);
    sBend = vec3(n.x, 0.0, n.y) * (0.34 + 0.4 * seaWild) * far * smoothstep(-0.02, 0.35, sDepth);
    // Foam: a ragged seam at the water's edge, and thin lines that run toward the shore
    float rag = texture2D(clouds, at * 0.31 + vec2(t * 0.012, -t * 0.009)).r * 0.55 + texture2D(clouds, at * 1.1 - vec2(t * 0.02, t * 0.013)).g * 0.45;
    float seam = smoothstep(0.075 + 0.05 * seaWild, 0.0, sDepth + (rag - 0.5) * 0.11);
    float run = fract(sDepth * 5.5 + t * 0.16 + (texture2D(clouds, at * 0.09).b - 0.5) * 2.2), line = smoothstep(0.0, 0.06, run) * smoothstep(0.26, 0.06, run);
    sFoam = max(seam * 0.95, line * smoothstep(0.42 + 0.3 * seaWild, 0.04, sDepth) * smoothstep(0.42, 0.62, rag) * 0.8);
    sFoam = max(sFoam, seaWild * smoothstep(0.80, 0.98, (a.z + b.z) * 0.62 + rag * 0.25) * smoothstep(0.2, 0.9, sDepth) * 0.6);
  }`;

export default class Sea extends Script {
  static props = {
    pale: '#7fdccb',      // the colour of shallow water
    middle: '#2aa3b0',
    deep: '#0f5f86',
    waves: 1,             // how fast they move
  };

  start() {
    world.sea = this;
    this.level = 0;                          // in levels, as in tide.js
    this.wild = { value: 0 };
    const color = (c) => ({ value: new THREE.Color(c) });
    this.own = { ...shared, seaFloor: { value: world.board.floor }, seaPlace: { value: world.board.place }, seaRipples: { value: ripplePicture() }, seaWild: this.wild, seaPale: color(this.pale), seaMiddle: color(this.middle), seaDeep: color(this.deep) };
    const material = special('sea', { roughness: 0.09, metalness: 0, transparent: true, depthWrite: false }, {
      uniforms: this.own, vertexTop: 'varying vec3 sSpot;', vertex: 'sSpot = (modelMatrix * vec4(transformed, 1.0)).xyz;', top: TOP,
      color: `sRead();
        if (sDepth < -0.015) discard;
        float sThick = 1.0 - exp(-max(sDepth, 0.0) * 1.55);
        vec3 sHue = mix(mix(seaPale, seaMiddle, smoothstep(0.0, 0.55, sThick)), seaDeep, smoothstep(0.45, 1.0, sThick));
        sHue *= 0.90 + 0.22 * texture2D(clouds, sSpot.xz * 0.017 + seaNow * 0.0013).r;
        vec4 sInk = hexInk(sSpot.xz); sInk.a *= 0.85 * (1.0 - smoothstep(1.2, 2.4, sDepth) * 0.6);
        diffuseColor.rgb = mix(mix(sHue, vec3(0.93, 0.97, 0.96), sFoam), sInk.rgb, sInk.a);
        diffuseColor.a = max(max(mix(0.16, 1.0, smoothstep(0.0, 0.93, sThick)) * smoothstep(-0.01, 0.05, sDepth), sFoam), sInk.a);`,
      rough: 'roughnessFactor = mix(roughnessFactor, 0.85, max(sFoam, sInk.a));',
      normal: 'normal = normalize(normal + (viewMatrix * vec4(sBend, 0.0)).xyz);',
      // Seen from the side, water is a mirror, however clear it is.
      end: `float sMirror = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 4.0);
        diffuseColor.a = max(diffuseColor.a, sMirror * smoothstep(0.0, 0.1, sDepth));
        outgoingLight = (totalDiffuse * diffuseColor.a + totalSpecular) / max(diffuseColor.a, 0.02);`,
    });
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1).rotateX(-Math.PI / 2), material);
    this.sheet.receiveShadow = true;
    this.sheet.renderOrder = 1;
    this.sheet.frustumCulled = false;
    this.object.node.add(this.sheet);
  }

  /** How high the sea stands, in levels, and how wild it is (0 to 1). */
  set(level, wild = 0) { this.level = level; this.goal = wild; }

  update(dt) {
    shared.seaNow.value += dt * this.waves;
    this.wild.value += ((this.goal ?? 0) - this.wild.value) * Math.min(1, dt * 1.2);
    // It breathes a little, even when the tide stands still
    const y = metres(this.level) + Math.sin(shared.seaNow.value * 0.9) * 0.012 - 0.02;
    shared.seaY.value = y;
    this.object.position.y = y;
  }
}
