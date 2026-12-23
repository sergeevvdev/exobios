import { rocks, geology, type Point } from "./world.ts";
import { distance, obstacles } from "./base.ts";
import type { Game } from "./survival.ts";

// A 40 cm grid inflated for the suit. Paths are cached outside save data.
const width = 125,
  pitch = 0.4,
  center = 62;
type Disc = Point & { r: number };
function block(map: Uint8Array, disc: Disc) {
  const r = disc.r + 0.37;
  for (
    let x = Math.max(0, Math.ceil((disc.x - r) / pitch) + center);
    x <= Math.min(width - 1, (disc.x + r) / pitch + center);
    x++
  )
    for (
      let z = Math.max(0, Math.ceil((disc.z - r) / pitch) + center);
      z <= Math.min(width - 1, (disc.z + r) / pitch + center);
      z++
    )
      if (
        Math.hypot(
          (x - center) * pitch - disc.x,
          (z - center) * pitch - disc.z,
        ) < r
      )
        map[x + width * z] = 1;
}
const terrain = new Uint8Array(width * width);
for (const rock of rocks) block(terrain, rock);
function at(i: number) {
  return {
    x: ((i % width) - center) * pitch,
    z: (Math.floor(i / width) - center) * pitch,
  };
}
function cell(n: number) {
  return Math.max(0, Math.min(width - 1, center + Math.round(n / pitch)));
}
function clearPath(start: Point, end: Point, barriers: Disc[]) {
  const dx = end.x - start.x,
    dz = end.z - start.z;
  return barriers.every((b) => {
    const t = Math.max(
      0,
      Math.min(
        1,
        ((b.x - start.x) * dx + (b.z - start.z) * dz) /
          (dx * dx + dz * dz || 1),
      ),
    );
    const x = start.x + t * dx - b.x,
      z = start.z + t * dz - b.z;
    return x * x + z * z >= (b.r + 0.31 - 1e-8) ** 2;
  });
}

// Keep turns around obstacles, but walk directly across open ground.
function smooth(start: Point, points: Point[], barriers: Disc[]) {
  const result: Point[] = [];
  let anchor = start;
  for (let i = 0; i < points.length;) {
    let j = i;
    while (j + 1 < points.length && clearPath(anchor, points[j + 1], barriers))
      j++;
    anchor = points[j];
    result.push(anchor);
    i = j + 1;
  }
  return result;
}
export function route(
  g: Game,
  start: Point,
  target: Point,
  reach: number,
  min = 0,
) {
  const rocks = geology(g.world.remote);
  const map = g.world.remote ? new Uint8Array(terrain.length) : terrain.slice();
  if (g.world.remote) for (const r of rocks) block(map, r);
  const solids = obstacles(g);
  for (const obstacle of solids) block(map, obstacle);
  const queue = new Int32Array(map.length),
    parent = new Int32Array(map.length);
  let head = 0,
    end = 0;
  const origin = cell(start.x) + width * cell(start.z);
  // The exact start can be up against a wall. Only seed cells visible from it.
  const barriers = [...rocks, ...solids].filter(
    (b) => distance(start, b) < b.r + 1.6,
  );
  for (let z = -1; z <= 1; z++)
    for (let x = -1; x <= 1; x++) {
      const i = origin + z * width + x,
        p = at(i);
      if (map[i] !== 0 || distance(p, start) > 0.9) continue;
      if (!clearPath(start, p, barriers)) continue;
      parent[i] = -1;
      queue[end++] = i;
      map[i] = 1;
    }
  while (head < end) {
    const i = queue[head++],
      d = distance(at(i), target);
    if (d <= reach && d >= min) {
      const points: Point[] = [];
      for (let j = i; j >= 0; j = parent[j]) points.push(at(j));
      return smooth(start, points.reverse(), [...rocks, ...solids]);
    }
    for (const delta of [1, -1, width, -width]) {
      if (
        (delta === 1 && i % width === width - 1) ||
        (delta === -1 && i % width === 0)
      )
        continue;
      const j = i + delta;
      if (map[j] !== 0) continue;
      map[j] = 1;
      parent[j] = i;
      queue[end++] = j;
    }
  }
  return null;
}
