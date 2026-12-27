// The ship that comes at every high tide, one to each island. It sails in from the open sea, waits at anchor, and leaves when the water goes.
// What it offers is in numbers.js (OFFERS), and on the screen in bar.js.
import * as THREE from 'three';
import { Script, clamp } from 'spritez';
import { world } from './world.js';
import { stuff } from './kit.js';
import { model } from './models.js';

const soft = (t) => t * t * (3 - 2 * t);

export default class Ship extends Script {
  static props = { seconds: 5, away: 24 };     // how long it takes, and from how far away it comes, in metres

  start() {
    world.ship = this;
    this.ships = [1, 2, 3].map(() => { const m = new THREE.Mesh(model('ship'), stuff(0)); m.castShadow = m.receiveShadow = true; m.visible = false; m.raycast = () => {}; m.rotation.order = 'YXZ'; this.object.node.add(m); return m; });
    this.time = 0;
    if (world.match) this.show(world.match);
  }

  show(match) {
    const { grid, berth } = match;
    this.places = [0, 1, 2].map((k) => { const i = grid.turn(berth, k), a = -k * Math.PI * 2 / 3; return { x: grid.x[i], z: grid.z[i], c: Math.cos(a), s: Math.sin(a) }; });      // the same course for everybody, turned like the map
    this.there = match.offers.length ? 1 : 0;
  }

  update(dt) {
    const { match } = world;
    if (!match || !this.places) return;
    this.time += dt;
    const comes = match.offers.length || (match.cargo.length && match.shipIn < this.seconds), stay = match.phase === 'high' && comes && (match.waits || match.rest > this.seconds);     // it knows the sea, and leaves in time
    this.leaving = !stay;
    this.there = clamp(this.there + dt / this.seconds * (stay ? 1 : -1), 0, 1);
    this.ships.forEach((m, k) => {
      const p = this.places[k], t = soft(this.there), rest = 1 - t, turn = this.leaving ? 1 : 0;
      m.visible = this.there > 0.001 && !match.sides[k + 1].out;
      if (!m.visible) return;
      // It comes along a bend: first toward the island, then along its shore
      const ox = -rest * this.away, oz = (rest ** 1.6) * this.away * 0.55, wz = -1.6 * Math.max(rest, 0.05) ** 0.6 * 0.55, y = world.sea.object.position.y;
      const x = p.x + ox * p.c + oz * p.s, z = p.z - ox * p.s + oz * p.c, dx = p.c + wz * p.s, dz = -p.s + wz * p.c;
      m.position.set(x, y + Math.sin(this.time * 1.3 + k) * 0.03 - 0.06, z);
      const face = Math.atan2(dx, dz) + turn * Math.PI, now = m.userData.face ?? face;
      let d = (face - now) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      m.userData.face = this.there < 0.02 && stay ? face : now + d * Math.min(1, dt * 2.2);
      m.rotation.set(Math.sin(this.time * 1.1 + k) * 0.025, m.userData.face, Math.sin(this.time * 0.9 + k * 2) * 0.045);
      if (this.there < 1 && Math.random() < dt * 40) world.puffs?.add('wake', x - Math.sin(m.userData.face) * 1.2, y + 0.02, z - Math.cos(m.userData.face) * 1.2, 1, 0.42, 1.5);
    });
  }
}
