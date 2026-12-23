import { distance, emptyBase, obstacles, covered } from "./base.ts";
import { extract, freshEcology, reserve, settle } from "./ecology.ts";
import { field } from "./field.ts";
import { geology, rig, fromView } from "./world.ts";
import type { Game } from "./survival.ts";

export function regions() {
  return {
    remote: false,
    other: {
      ecology: freshEcology(),
      taken: [] as string[],
      base: emptyBase(),
      field: field(),
    },
    station: {
      running: false,
      progress: 0,
      produced: 0,
      delivered: 0,
      flight: 0,
    },
  };
}
export function travel(g: Game) {
  if (!g.vitals.health || g.crew.jobs.length) return false;
  const w = g.world,
    old = w.other;
  const local = {
    ecology: g.ecology,
    taken: g.taken,
    base: g.base,
    field: g.field,
  };
  const { fibers, quiet, armor } = g.field;
  Object.assign(g, old);
  Object.assign(g.field, { fibers, quiet, armor });
  w.other = local;
  w.remote = !w.remote;
  const barriers = [...geology(w.remote), ...obstacles(g)];
  const spots: { x: number; z: number }[] = [];
  for (let radius = 0; radius < 20 && spots.length < 2; radius++) {
    for (let i = 0; i < 16; i++) {
      const p = fromView(
        radius * Math.cos((i * Math.PI) / 8),
        radius * Math.sin((i * Math.PI) / 8),
      );
      if (
        barriers.every((b) => distance(b, p) > b.r + 0.4) &&
        spots.every((q) => distance(q, p) > 0.85)
      )
        spots.push(p);
      if (spots.length === 2) break;
    }
  }
  g.player = spots[0];
  if (g.crew.mate) g.crew.mate.player = spots[1];
  return true;
}
export function toggleRig(g: Game) {
  const s = g.world.station;
  if (
    !g.world.remote ||
    !g.vitals.health ||
    distance(g.player, rig) > 2.35 ||
    covered(g, "east") ||
    g.ecology.east.mined >= reserve
  )
    return false;
  s.running = !s.running;
  return true;
}
export function transit(g: Game, dt: number) {
  const { remote, other, station: s } = g.world;
  settle(other.ecology, dt);
  for (const z of ["west", "east"] as const) {
    other.field[z].charge = 0;
    other.field[z].repelled = Math.max(0, other.field[z].repelled - dt);
  }
  const cell = (remote ? g : other).ecology.east;
  if (s.flight > 0) {
    s.flight = Math.max(0, s.flight - dt);
    if (s.flight < 1e-8) {
      s.flight = 0;
      s.delivered++;
    }
  }
  if (!s.running) return;
  if (cell.mined >= reserve) {
    s.running = false;
    s.progress = 0;
    return;
  }
  s.progress += dt / [5, 7, 10][cell.stage];
  if (s.progress >= 1 - 1e-9) {
    s.progress = 0;
    if (extract(cell, g.field.quiet)) {
      s.produced++;
      s.flight = 4;
    }
    if (cell.mined === reserve) s.running = false;
  }
}
