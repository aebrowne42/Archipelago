// Sums that come out the same on every computer, down to the very last digit. When friends play together, every computer works out the whole
// match by itself, so all of them have to get exactly the same numbers. +, -, *, / and square roots always do, but Math.sin and its relatives
// are a tiny bit different in every browser, and a tiny bit is enough: after a few minutes nothing would stand where it stands for the others.
// So the rules (match.js and everything it uses) take these instead. They are made of nothing but +, -, *, / and square roots.
const { PI, LN2 } = Math, HALF = PI / 2;

/** How long is a line that goes so far to the side and so far down? */
export const hypot = (x, z) => Math.sqrt(x * x + z * z);

// Good for angles up to an eighth of a circle. All others are led back to these
const small = (x) => { const s = x * x; return x * (1 - s / 6 * (1 - s / 20 * (1 - s / 42 * (1 - s / 72 * (1 - s / 110 * (1 - s / 156 * (1 - s / 210))))))); };
const round = (x) => { const s = x * x; return 1 - s / 2 * (1 - s / 12 * (1 - s / 30 * (1 - s / 56 * (1 - s / 90 * (1 - s / 132 * (1 - s / 182)))))); };
export function sin(x) {
  const n = Math.round(x / HALF), rest = x - n * HALF, k = ((n % 4) + 4) % 4;
  return k === 0 ? small(rest) : k === 1 ? round(rest) : k === 2 ? -small(rest) : -round(rest);
}
export function cos(x) {
  const n = Math.round(x / HALF), rest = x - n * HALF, k = ((n % 4) + 4) % 4;
  return k === 0 ? round(rest) : k === 1 ? -small(rest) : k === 2 ? -round(rest) : small(rest);
}

/** The angle whose tangent is t, for t from 0 to 1. Halving the angle twice makes the row of numbers short. */
function angle(t) {
  const a = t / (1 + Math.sqrt(1 + t * t)), b = a / (1 + Math.sqrt(1 + a * a)), s = b * b;
  let sum = 0;
  for (let n = 23; n > 0; n -= 2) sum = 1 / n - s * sum;
  return 4 * b * sum;
}
export function atan2(y, x) {
  const a = Math.abs(y), b = Math.abs(x);
  if (!a && !b) return 0;
  const t = a <= b ? angle(a / b) : HALF - angle(b / a), turned = x < 0 ? PI - t : t;
  return y < 0 ? -turned : turned;
}
export const asin = (x) => atan2(x, Math.sqrt(Math.max(0, 1 - x * x)));

/** x to the power of p, for any p, and x from 0 up. */
export function pow(x, p) {
  if (!(x > 0)) return 0;
  let m = x, k = 0;
  while (m > 1.42) { m /= 2; k++; }
  while (m < 0.71) { m *= 2; k--; }
  const z = (m - 1) / (m + 1), s = z * z;
  let sum = 0;
  for (let n = 23; n > 0; n -= 2) sum = 1 / n + s * sum;
  const e = p * (k * LN2 + 2 * z * sum), n = Math.round(e / LN2), r = e - n * LN2;      // e: the logarithm of the answer
  let out = 1;
  for (let i = 16; i > 0; i--) out = 1 + out * r / i;
  for (let i = 0; i < n; i++) out *= 2;
  for (let i = 0; i > n; i--) out /= 2;
  return out;
}
