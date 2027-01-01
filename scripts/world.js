// What all scripts share: the match that is being played, and everything that shows it.
// `me` is the side you play. Alone that is always 1, the island in the south. With friends it can be any, and then the camera turns, so that everybody has their own island in
// front of them. `watch`: you only look on while three computers play (game.js, watch). Then no side is yours, and `me` only says from where you look. `folk`: how the screen calls everybody, see bits.js. `party`: the friends you play with (party.js), or null when you play alone.
export const world = { match: null, me: 1, folk: [], party: null, watch: false, game: null, board: null, sea: null, town: null, shore: null, crowd: null, camera: null, hud: null };

/** How far the world is turned for you, in radians: the island of side 2 lies in the north-west, that of side 3 in the north-east. */
export const turned = () => (world.me - 1) * -Math.PI * 2 / 3;
/** From directions on your screen (to the right, toward you) to directions in the world. With `back` the other way round. */
export function aside(x, z, back = false) { const a = back ? -turned() : turned(), c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, z * c - x * s]; }
/** Is this side yours? When you only look on, none is. */
export const isMe = (side) => !world.watch && side === world.me;
/** The two others, first the one to the left of you as the board goes around, or all three when you only look on. Only those who have ever lived there. */
export const neighbours = (m) => (world.watch ? [1, 2, 3] : [world.me % 3 + 1, (world.me + 1) % 3 + 1]).filter((k) => m.sides[k].out >= 0);
