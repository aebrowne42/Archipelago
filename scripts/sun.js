// The light tells the time, and it is the only clock that everybody can see. A low tide is a day: the sea falls in the morning, and when the
// shadows grow long, it comes back. High tide is the night: dusk, moonlight, and when it dawns, the sea will fall again.
import * as THREE from 'three';
import { Script, clamp, lerp } from 'spritez';
import { turned, world } from './world.js';
import { shared } from './paint.js';

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export default class Sun extends Script {
  static props = {
    morning: '#ffd9a0', noon: '#fff4e2', evening: '#ffb070', moon: '#8fb2ff',   // the colour of the light
    strongest: 1.25,                                            // at noon
    calm: 1.05,                                                 // in the evening
    night: 0.55,                                                // how bright the moon is. 1 makes the nights nearly as bright as the days
  };

  start() {
    this.lamp = this.object.node.userData.parts?.light;
    this.now = null;
  }

  /** Where the sun (or the moon) should stand now: height and side in degrees, colour, strength, light of the sky, and how dark the night is. */
  goal() {
    const m = world.match, { game } = world, evening = { up: 33, side: -52, color: mix(this.noon, this.evening, 0.5), power: this.calm, sky: 0.86, night: 0 };
    if (!m || game?.state === 'end') return evening;
    if (m.phase === 'high') {
      if (m.waits) return evening;                                       // no time runs, so it stays evening
      const gone = m.calm - m.rest, dusk = gone < 7, dawn = m.rest < 13;     // seconds
      if (dawn) return { up: 24, side: 50, color: mix(this.morning, this.evening, 0.35), power: 0.9, sky: 0.78, night: 0.15 };
      if (dusk) return { ...evening, up: 24, color: mix(this.evening, '#ff9a5a', 0.3), night: 0.1 };
      return { up: 52, side: 14, color: new THREE.Color(this.moon), power: this.night, sky: 0.4, night: 1 };
    }
    const t = m.clock / m.sea.seconds, high = Math.sin(Math.PI * clamp(t, 0, 1));
    return { up: 26 + 32 * high, side: lerp(48, -58, t), color: t < 0.5 ? mix(this.morning, this.noon, Math.min(1, t * 3.2)) : mix(this.noon, this.evening, clamp((t - 0.55) * 2.4, 0, 1)), power: lerp(0.85, this.strongest, high), sky: lerp(0.8, 1, high), night: 0 };
  }

  lateUpdate(dt) {
    const g = this.goal(), n = this.now ??= g, k = 1 - Math.exp(-(world.match?.phase === 'high' ? 0.55 : 1.6) * Math.min(0.05, dt || 0.016));      // dusk and dawn come slowly
    // When sun and moon change places, the light goes down for a moment, so that nobody sees the shadows run
    const far = Math.min(1, Math.abs(g.side - n.side) / 40);
    for (const key of ['up', 'side', 'power', 'sky', 'night']) n[key] += ((key === 'power' ? g.power * (1 - 0.45 * far) : g[key]) - n[key]) * (key === 'side' ? k * 1.5 : k);
    shared.night.value = n.night;
    n.color = n.color.clone().lerp(g.color, k);
    this.object.rotation.set(-n.up, n.side + turned() * 180 / Math.PI, 0);      // the same light for everybody, whatever side they look from
    if (!this.lamp) return;
    this.lamp.color.copy(n.color);
    this.lamp.intensity = n.power * 2.6;
    this.scene ??= this.object.node.parent;
    if (this.scene?.isScene) this.scene.environmentIntensity = n.sky;
    if (world.puffs) world.puffs.light.value = 0.55 + n.power * 0.4;
    // The shadows have to reach over everything that can be seen
    const wide = clamp((world.camera?.now.far ?? 40) * 1.12 + 10, 26, 96), c = this.lamp.shadow.camera;
    if (Math.abs(c.right - wide) > 3) { Object.assign(c, { left: -wide, right: wide, top: wide, bottom: -wide, far: 330 }); c.updateProjectionMatrix(); }
  }
}
