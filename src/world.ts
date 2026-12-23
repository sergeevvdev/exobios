export type Point = { x: number; z: number };
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const rng = random(81);
export const rocks: (Point & { r: number; h: number })[] = [];
export function fromView(u: number, v: number) {
  return { x: (u + v) * Math.SQRT1_2, z: (v - u) * Math.SQRT1_2 };
}
// Outcrop centres in the opening camera's horizontal and depth axes.
for (const [u, v, size] of [
  [-6, -2, 1.15],
  [4, -4, 1.25],
  [8, -2, 0.85],
  [-3, 5, 1.1],
  [6, 5, 1],
  [-1, -9, 0.9],
  [-10, 4, 1],
  [-13, -5, 1.5],
  [13, 3, 1.4],
  [2, 11, 1.2],
  [-7, 13, 1.6],
  [10, -12, 1.6],
  [-8, -15, 1],
  [16, -6, 1],
  [-17, 6, 1.3],
  [0, -19, 1.5],
  [18, 10, 1],
  [-16, -12, 1],
  [-2, 21, 1.6],
  [16, -14, 1],
  [-17, 13, 1],
  [22, 0, 1.5],
  [-24, 0, 1.6],
]) {
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4,
      d = Math.sqrt(i) * 0.56;
    const r = (0.43 + rng() * 0.52) * (1.2 - d * 0.26) * size;
    rocks.push({
      ...fromView(
        u + Math.cos(a) * d * size * 1.25,
        v + Math.sin(a) * d * size * 0.75,
      ),
      r,
      h: (0.55 + rng() * 3.7) * size * (1.15 - d * 0.35),
    });
  }
}
export const step = 1 / 60;
export function move(
  p: Point,
  right: number,
  back: number,
  angle: number,
  free: boolean,
  obstacles: (Point & { r: number })[] = [],
  remote = false,
) {
  const scale =
    ((free ? 8 : 3.6) * step) / Math.max(1, Math.hypot(right, back));
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const clamp = (n: number) => Math.max(-25, Math.min(25, n));
  p.x = clamp(p.x + scale * (right * c + back * s));
  p.z = clamp(p.z + scale * (back * c - right * s));
  if (free) return;
  for (let pass = 0; pass < 3; pass++) {
    for (const group of [geology(remote), obstacles])
      for (const b of group) {
        const dx = p.x - b.x,
          dz = p.z - b.z,
          r = b.r + 0.31;
        if (dx * dx + dz * dz >= r * r) continue;
        if (dx === 0 && dz === 0) {
          p.x = b.x + r;
          continue;
        }
        const k = r / Math.hypot(dx, dz);
        p.x = clamp(b.x + dx * k);
        p.z = clamp(b.z + dz * k);
      }
  }
}

// Hand-placed reefs leave a clear central landing strip.
export const rig = fromView(2.6, -2.3);
export const reefs = [
  [-4, -2.7, 0.95],
  [-5, -4, 1.05],
  [-3.4, 3, 0.83],
  [0.4, 4, 1.24],
  [1.4, -5, 1.15],
  [5.8, -3.6, 1.3],
  [7, -4.6, 0.9],
  [6, 3.8, 1.2],
  [-8, 4, 1.4],
  [-9, -1, 1.2],
  [-10, -6, 2],
  [-6, -10, 1.7],
  [4, -12, 1.8],
  [10, -9, 2],
  [13, -3, 1.2],
  [12, 4, 1.3],
  [10, 10, 2],
  [1, 11, 1.5],
  [-5, 9, 1.8],
  [-14, 6, 2],
  [-16, -4, 1.4],
  [-1, -17, 2],
  [16, 5, 1.5],
  [4, 16, 2],
  [-9, 15, 1.2],
].map(([u, v, r]) => ({ ...fromView(u, v), r }));
export function geology(remote: boolean) {
  return remote ? [...reefs, { ...rig, r: 0.83 }] : rocks;
}
