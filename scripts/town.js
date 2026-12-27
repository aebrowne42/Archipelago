// Everything that stands on land: buildings and building sites, trees, stones, dikes, and the flags on the little islands.
// It looks at the match every frame and shows what has changed.
import * as THREE from 'three';
import { Script, clamp } from 'spritez';
import { aside, turned, world } from './world.js';
import { Herd, stuff } from './kit.js';
import { model } from './models.js';
import { makeDice } from './hex.js';
import { shared } from './paint.js';

const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
const place = (x, y, z, angle = 0, s = 1) => m4.compose(at.set(x, y, z), turn.setFromAxisAngle(UP, angle), size.setScalar(s));
const shapeOf = (h) => (h.type === 'light' ? `light${Math.max(1, h.stage)}` : h.type);
const isSite = (h) => h.site && !h.stage;       // nothing stands there yet but a scaffold
const nameOf = (h) => (isSite(h) ? `site ${h.type}` : shapeOf(h));
const bounce = (t) => (t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);     // grows, goes a little too far, comes back

export default class Town extends Script {
  start() {
    world.town = this;
    const n = this.object.node, make = (name, max, options) => new Herd(n, model(name), max, options);
    this.trees = { pine: make('pine', 260, { wind: 1 }), leafy: make('leafy', 260, { wind: 1 }) };
    this.herbs = { bush: make('bush', 220, { wind: 1 }), reeds: make('reeds', 380, { wind: 1 }), flowers: make('flowers', 220, { wind: 1 }), boulder: make('boulder', 90), cliff: make('cliff', 24), piles: make('piles', 200) };
    for (const h of [this.herbs.flowers, this.herbs.reeds]) h.mesh.castShadow = false;
    this.shown = new Map();
    this.posts = [];
    this.falling = [];
    // The light of the great lighthouse: two long, faint beams that turn
    const beam = new THREE.CylinderGeometry(0.1, 1.5, 15, 20, 1, true).translate(0, -7.5, 0).rotateX(-Math.PI / 2);
    this.beams = [1, 2, 3].map(() => { const g = new THREE.Group(); for (const s of [0, Math.PI]) { const b = new THREE.Mesh(beam, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { power: { value: 0.5 } }, vertexShader: 'varying float far; varying float rim; void main() { far = -position.z / 15.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); rim = abs(dot(n, normalize(p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float far; varying float rim; uniform float power; void main() { gl_FragColor = vec4(vec3(1.0, 0.9, 0.62) * power, pow(1.0 - abs(far), 1.6) * rim * 0.55); }' })); b.rotation.y = s; b.raycast = () => {}; g.add(b); } g.visible = false; n.add(g); return g; });
    // At night there is a fire in front of every Hall. (A light that is added later would make the game stutter for a moment, so they are always there)
    this.fires = [1, 2, 3].map(() => { const l = new THREE.PointLight('#ffa040', 0, 7, 1.6); n.add(l); return l; });
    // What you are about to build, half see-through
    this.ghost = new THREE.Mesh(model('cottage'), this.ghostly = stuff(1).clone());
    Object.assign(this.ghostly, { transparent: true, opacity: 0.62, onBeforeCompile: stuff(1).onBeforeCompile, customProgramCacheKey: stuff(1).customProgramCacheKey });
    this.ghost.visible = false; this.ghost.raycast = () => {};
    n.add(this.ghost);
    this.time = 0;
    if (world.match) this.show(world.match);
  }

  show(match) {
    this.match = match;
    for (const b of this.shown.values()) this.object.node.remove(b.mesh);
    for (const b of [...this.posts, ...this.falling]) this.object.node.remove(b.mesh);
    this.shown.clear(); this.falling = [];
    this.woods = '';
    // The little islands: what makes them special, and a flag that shows whose they are. A home gets such a flag when its Hall has fallen
    this.posts = match.isles.map((isle) => {
      const post = this.put(model('post'), isle.owner, isle.middle), thing = isle.home ? new THREE.Group() : this.put(model(isle.name), 0, isle.middle);
      if (isle.home) { thing.position.copy(post.position); this.object.node.add(thing); }
      thing.rotation.y = turned();
      thing.add(post); post.position.set(0.66, 0, 0.42); post.rotation.y = 0;
      return { isle, mesh: thing, post, side: -1 };
    });
    this.first = true;      // what stands there already does not have to grow first
  }

  put(shape, side, i, angle = 0) {
    const { grid } = this.match, mesh = new THREE.Mesh(shape, stuff(side));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(grid.x[i], world.board.heightAt(grid.x[i], grid.z[i]), grid.z[i]);
    mesh.rotation.y = angle;
    mesh.raycast = () => {};
    this.object.node.add(mesh);
    return mesh;
  }

  /** Trees, bushes, stones. Done again when something was built or a dike has come. */
  plant() {
    const { match, trees, herbs } = this, { grid } = match, all = [...Object.values(trees), ...Object.values(herbs)], ground = (x, z) => world.board.heightAt(x, z);
    all.forEach((h) => h.begin());
    for (let i = 0; i < grid.count; i++) {
      const dice = makeDice(i * 31 + 7), kind = match.kind[i], house = match.house[i], x = grid.x[i], z = grid.z[i];
      const some = (many, far, f) => { for (let k = 0; k < many; k++) { const a = dice() * 6.283, r = Math.sqrt(dice()) * far; f(x + Math.cos(a) * r, z + Math.sin(a) * r, k); } };
      if (kind === 'rock') { herbs.cliff.put(place(x, ground(x, z) - 0.12, z, dice() * 6.28, 0.85 + dice() * 0.3)); some(2, 0.95, (px, pz) => herbs.boulder.put(place(px, ground(px, pz), pz, dice() * 6.28, 0.7 + dice() * 0.5))); continue; }
      if (kind === 'sea') continue;
      if (match.dikes.includes(i)) {   // poles where it holds back the sea
        for (const n of grid.near[i]) if (match.kind[n] === 'sea') { const dx = grid.x[n] - x, dz = grid.z[n] - z, px = x + dx * 0.5, pz = z + dz * 0.5; herbs.piles.put(place(px, 0.16, pz, Math.atan2(dx, dz))); }
      }
      if (match.special(i) || house) { if (house) some(2, 0.95, (px, pz) => { if (Math.hypot(px - x, pz - z) > 0.8) herbs.reeds.put(place(px, ground(px, pz) - 0.01, pz, dice() * 6.28)); }); continue; }
      if (kind === 'wood') {
        const spots = [];
        for (let k = 0; k < 40 && spots.length < 7; k++) { const a = dice() * 6.283, r = Math.sqrt(dice()) * 0.86, p = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (spots.every((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) > 0.42)) spots.push(p); }
        for (const [px, pz] of spots) { const pine = dice() < 0.62; trees[pine ? 'pine' : 'leafy'].put(place(px, ground(px, pz) - 0.02, pz, pine ? dice() * 0.9 - 0.45 + turned() : dice() * 6.28, 0.85 + dice() * 0.5)); }
      } else if (kind === 'hill') some(3, 0.75, (px, pz, k) => herbs.boulder.put(place(px, ground(px, pz) - 0.02, pz, dice() * 6.28, k ? 0.5 + dice() * 0.5 : 1.2)));
      some(kind === 'hill' ? 1 : 3, 0.9, (px, pz) => { const y = ground(px, pz), what = dice(); if (y < 0.14) return; herbs[y < 0.27 ? 'reeds' : what < 0.35 ? 'bush' : what < 0.65 ? 'reeds' : 'flowers'].put(place(px, y - 0.01, pz, dice() * 6.28, 0.8 + dice() * 0.5)); });
    }
    all.forEach((h) => h.end());
  }

  on(e) {
    const { grid } = this.match;
    if (e.type === 'built') { world.puffs?.add('joy', grid.x[e.tile], 1, grid.z[e.tile], 10, 0.5); world.puffs?.add('dust', grid.x[e.tile], 0.5, grid.z[e.tile], 12, 0.75); }
    if (e.type === 'ruined' || e.type === 'dimmed') { world.puffs?.add('dust', grid.x[e.tile], 0.6, grid.z[e.tile], 26, 0.7, 1.6); world.puffs?.add('soot', grid.x[e.tile], 0.7, grid.z[e.tile], 8, 0.4); this.quake(e.tile, 0.35); }
    if (e.type === 'fallen') { world.puffs?.add('dust', grid.x[e.tile], 0.7, grid.z[e.tile], 34, 1.2, 1.7); world.puffs?.add('soot', grid.x[e.tile], 0.9, grid.z[e.tile], 14, 0.7, 0.8); this.quake(e.tile, 0.9); }
    if (e.type === 'battered') { const b = this.shown.get(e.tile); if (b) { b.shake = 0.2; if (Math.random() < 0.5) world.puffs?.add('dust', grid.x[e.tile], 0.5, grid.z[e.tile], 1, 0.5, 0.7); } }
  }

  /** Something heavy falls down. The picture only shakes when you are looking there. */
  quake(i, amount) { const { grid } = this.match, { now } = world.camera; if (Math.hypot(grid.x[i] - now.x, grid.z[i] - now.z) < now.far * 0.5) world.camera.shake(amount); }

  update(dt) {
    const { match } = this;
    if (!match) return;
    const { grid } = match;
    this.time += dt;
    let woods = match.dikes.length;
    for (let i = 0; i < grid.count; i++) {
      if (match.kind[i] === 'wood') woods = (woods * 33 + i) | 0;
      const h = match.house[i], b = this.shown.get(i);
      if (h) woods = (woods * 33 + i + 5) | 0;
      if (!h) { if (b) { this.shown.delete(i); b.t = 0; this.falling.push(b); } continue; }
      const name = nameOf(h);
      if (b && b.name === name && b.side === h.side) continue;
      if (b) this.object.node.remove(b.mesh);
      const turnBy = ['field', 'yard', 'hall', 'light'].includes(h.type) ? 0 : ((i * 37) % 7 - 3) * 0.16, dike = h.type === 'dike', site = isSite(h) && !dike, mesh = this.put(model(site ? 'scaffold' : shapeOf(h)), h.side, i, turnBy + turned());
      // On a site the building grows slowly out of the ground, between poles and planks
      let inside = null;
      if (site) { inside = new THREE.Mesh(model(shapeOf(h)), stuff(h.side)); inside.castShadow = inside.receiveShadow = true; inside.raycast = () => {}; mesh.add(inside); }
      if (dike) mesh.position.y = -0.5;
      this.shown.set(i, { mesh, inside, dike, name, side: h.side, house: h, t: this.first || (b && b.name === name) ? 1 : b ? 0.3 : 0, y: mesh.position.y, smoke: Math.random() * 3 });
      if (!this.first) world.puffs?.add('dust', grid.x[i], mesh.position.y + 0.1, grid.z[i], 16, 0.75);
      if (match.kind[i] !== 'sea') this.wasDike = null;
    }
    this.first = false;
    if (woods !== this.woods) { this.woods = woods; this.plant(); this.settle = 1.2; }
    if (this.settle > 0 && (this.settle -= dt) <= 0) this.plant();      // once more when a new dike has stopped rising

    this.beams.forEach((g) => { g.visible = false; });
    const [fx, fz] = aside(0.1, 1.1);
    this.fires.forEach((l, k) => { const i = match.halls[k + 1]; l.position.set(grid.x[i] + fx, world.board.heightAt(grid.x[i], grid.z[i]) + 1.1, grid.z[i] + fz); l.intensity = (match.sides[k + 1].out ? 0 : shared.night.value) * (13 + Math.sin(this.time * 9 + k) * 1.2 + Math.sin(this.time * 23) * 0.7); });
    for (const [i, b] of this.shown) {
      const { house, mesh } = b, share = house.hp / house.max;
      if (b.t < 1) b.t = Math.min(1, b.t + dt * 1.7);
      const done = house.site ? 1 - house.site.left / house.site.work : 1;
      b.y += ((b.dike ? -0.45 * (1 - done) : world.board.heightAt(grid.x[i], grid.z[i])) - b.y) * Math.min(1, dt * 6);
      if (b.inside) b.inside.scale.set(0.97, 0.1 + 0.8 * done, 0.97);
      b.shake = Math.max(0, (b.shake ?? 0) - dt);
      const s = bounce(b.t);
      mesh.scale.set(2 - s > 1.2 ? 1.2 : 2 - s, Math.max(0.02, s), 2 - s > 1.2 ? 1.2 : 2 - s);
      mesh.position.set(grid.x[i] + (Math.random() - 0.5) * b.shake * 0.16, b.y, grid.z[i] + (Math.random() - 0.5) * b.shake * 0.16);
      // Smoke from the chimneys, and from what is burning
      if ((b.smoke -= dt) < 0) {
        const c = Math.cos(mesh.rotation.y), q = Math.sin(mesh.rotation.y), from = (x, y, z) => [grid.x[i] + x * c + z * q, b.y + y, grid.z[i] - x * q + z * c];
        b.smoke = 0.35 + Math.random() * 0.4;
        if (house.site || !house.side) { /* no fire is lit yet, or nobody lives there any more */ } else if (share < 0.66) { world.puffs?.add(share < 0.33 ? 'soot' : 'smoke', ...from(0, 0.75, 0), 1, 0.3); if (share < 0.45) world.puffs?.add('fire', ...from(0, 0.5, 0.1), 3, 0.34); }
        else if (house.type === 'hall') world.puffs?.add('smoke', ...from(-0.3, 1.16, -0.22), 1, 0.02);
        else if (house.type === 'cottage') world.puffs?.add('smoke', ...from(0.14, 0.74, -0.2), 1, 0.02, 0.7);
      }
      if (house.type === 'light' && house.stage === 3) { const g = this.beams[house.side - 1]; g.visible = true; g.position.set(grid.x[i], b.y + 2.32, grid.z[i]); g.rotation.y = this.time * 0.7 + house.side; }
    }
    this.falling = this.falling.filter((b) => {
      b.t += dt;
      b.mesh.position.y = b.y - b.t * b.t * 1.5; b.mesh.rotation.z = b.t * 0.3; b.mesh.rotation.x = b.t * 0.16;
      if (b.t < 1) return true;
      this.object.node.remove(b.mesh);
      return false;
    });
    for (const p of this.posts) if (p.isle.home) p.mesh.visible = !!match.sides[p.isle.home].out;
    for (const p of this.posts) if (p.side !== p.isle.owner) { p.side = p.isle.owner; p.post.material = stuff(p.side); p.lift = 0; }
    for (const p of this.posts) if (p.lift < 1) { p.lift = Math.min(1, p.lift + dt * 1.5); p.post.scale.y = 0.4 + 0.6 * bounce(p.lift); }
  }

  /** Shows what would be built there. Without a type it goes away. */
  preview(type, i, ok) {
    this.ghost.visible = !!type && i >= 0 && type !== 'dike';
    if (!this.ghost.visible) return;
    const { grid } = this.match, light = type === 'light' ? `light${Math.min(3, (this.match.house[i]?.stage ?? 0) + 1)}` : type;
    this.ghost.geometry = model(light);
    this.ghost.rotation.y = turned();
    this.ghost.position.set(grid.x[i], world.board.heightAt(grid.x[i], grid.z[i]) + 0.05 + Math.sin(performance.now() * 0.005) * 0.03, grid.z[i]);
    this.ghostly.color.set(ok ? '#ffffff' : '#ff6a55');
    this.ghostly.opacity = ok ? 0.72 : 0.4;
  }
}
