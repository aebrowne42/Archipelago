// The camera: looks down on the board from the side where your island lies, so it is always in front of you. WASD, the arrow keys or the middle mouse button move it, the wheel zooms.
import * as THREE from 'three';
import { Script, input, clamp } from 'spritez';
import { aside, turned, world } from './world.js';

export default class Eye extends Script {
  static props = {
    keySpeed: 1.0,       // how fast it moves with the keys
    zoomStep: 1.12,      // how much one click of the wheel zooms
    smooth: 9,           // higher is snappier, lower is softer
    closest: 11,         // metres
    farthest: 76,
    steep: 54,           // degrees it looks down from far away
    flat: 40,            // and from close by
  };

  start() {
    world.camera = this;
    this.goal = { x: 0, z: 12, far: 40 };
    this.now = { ...this.goal };
    this.free = true;    // may the player move it?
    this.shaking = 0;
    this.lens = this.object.node.children.find((c) => c.isCamera);
  }

  /** Go and look at a place. */
  look(x, z, far = this.goal.far, atOnce = false) { Object.assign(this.goal, { x, z, far }); if (atOnce) Object.assign(this.now, this.goal); }
  /** Moves the map along with the mouse. */
  drag(dx, dy) { const k = this.goal.far * 0.00125, [x, z] = aside(dx * k, dy * k * 1.35); this.goal.x -= x; this.goal.z -= z; this.now.x = this.goal.x; this.now.z = this.goal.z; }
  /** Home, and the whole map. */
  home() { if (world.watch) { this.all(); return; } const m = world.match, i = m.halls[world.me], [x, z] = aside(1.8, -0.6); this.look(m.grid.x[i] + x, m.grid.z[i] + z, 26); }
  all(atOnce = false) { this.look(...aside(0, 6.4), 76, atOnce); }
  shake(amount) { this.shaking = Math.max(this.shaking, amount); }

  /** The line from the eye through a spot on the screen. */
  ray(x, y) {
    this.lens.updateWorldMatrix(true, false);
    const caster = new THREE.Raycaster();
    caster.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.lens);
    return caster.ray;
  }
  /** The place on the ground or on the water under a spot on the screen. */
  spot(x, y) { const r = this.ray(x, y); return world.board.hit(r.origin, r.direction); }

  lateUpdate(dt) {
    const { goal, now } = this, real = Math.min(0.05, dt || 1 / 60);
    const { game, hud } = world;
    if (game?.state === 'title') {   // behind the title it drifts slowly over the sea floor
      this.time = (this.time ?? 0) + real;
      this.look(-6 + Math.sin(this.time * 0.05) * 6, 13 + Math.cos(this.time * 0.037) * 4, 30);
    } else if (this.free && !hud?.page) {
      const speed = this.keySpeed * goal.far * 0.75 * real;
      const [sx, sz] = aside(input.x * speed, -input.y * speed);
      goal.x += sx; goal.z += sz;
      if (input.held('mouse-middle')) this.drag(input.mouse.dx, input.mouse.dy);
      if (input.mouse.wheel) goal.far = clamp(goal.far * this.zoomStep ** input.mouse.wheel, this.closest, this.farthest);
      const room = clamp(1.15 - goal.far / this.farthest, 0.12, 1), [vx, vz] = aside(goal.x, goal.z, true);      // so far to the side, and so far toward you
      [goal.x, goal.z] = aside(clamp(vx, -26 * room, 26 * room), clamp(vz, -25 * room, 25 * room + 1.5));
    }
    const k = 1 - Math.exp(-this.smooth * real);
    for (const n of ['x', 'z', 'far']) now[n] += (goal[n] - now[n]) * k;
    const share = clamp((now.far - this.closest) / (this.farthest - this.closest), 0, 1), pitch = (this.pitch ?? this.flat + (this.steep - this.flat) * Math.sqrt(share)) * Math.PI / 180;
    this.shaking = this.shaking > 0.002 ? this.shaking * Math.exp(-5 * real) : 0;
    const s = () => (Math.random() - 0.5) * this.shaking;
    const [bx, bz] = aside(0, Math.cos(pitch) * now.far);
    this.object.position.set(now.x + bx + s(), Math.sin(pitch) * now.far + s(), now.z + bz + s());
    this.object.rotation.set(-pitch * 180 / Math.PI, turned() * 180 / Math.PI, 0);
  }
}
