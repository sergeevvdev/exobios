import { threatened } from "./field.ts";
import { fromView, type Point } from "./world.ts";
import type { Game } from "./survival.ts";
import type { Kind } from "./base.ts";
import type { Zone } from "./ecology.ts";
import type { Item } from "./supplies.ts";

export type Id = 0 | 1;
export const names = ["Алекс", "Мира"];
export type Person = {
  player: Point;
  vitals: Record<Item, number>;
  bag: Record<Item, number>;
};
export type Order =
  | { type: "mine"; zone: Zone; remaining: number }
  | { type: "build"; kind: Kind; point: Point }
  | { type: "haul"; id: string; carrying: boolean };
export type Job = Order & { worker: Id | null; progress: number };
export const maxJobs = 4;
export const landings = [
  fromView(-1.5, -4.25),
  fromView(1, 3),
  fromView(-7, -7),
  fromView(8, -7),
];
export const podRadius = 0.73;
export const rescueReach = 2.2;
export function emptyCrew() {
  return {
    active: 0 as Id,
    mate: null as Person | null,
    landing: 0,
    jobs: [] as Job[],
  };
}
export function other(g: Game): Id {
  return g.crew.active === 0 ? 1 : 0;
}
export function member(g: Game, id: Id): Person | null {
  return g.crew.active === id ? g : g.crew.mate;
}
export function pod(g: Game) {
  return g.world.remote || g.crew.mate ? null : landings[g.crew.landing];
}
export function rescue(g: Game) {
  const p = pod(g);
  if (
    !p ||
    !g.vitals.health ||
    Math.hypot(g.player.x - p.x, g.player.z - p.z) > rescueReach
  )
    return false;
  g.crew.mate = {
    player: { ...p },
    vitals: { health: 88, oxygen: 92, water: 85 },
    bag: { oxygen: 0, water: 0, health: 0 },
  };
  return true;
}
export function switchLeader(g: Game) {
  const mate = g.crew.mate;
  if (!mate?.vitals.health) return false;
  g.crew.mate = { player: g.player, vitals: g.vitals, bag: g.bag };
  g.player = mate.player;
  g.vitals = mate.vitals;
  g.bag = mate.bag;
  g.crew.active = other(g);
  return true;
}
// A collected item stays with the carrier even when a delivery is interrupted.
export function release(g: Game, id: Id) {
  for (const j of [...g.crew.jobs]) {
    if (j.worker !== id) continue;
    if (j.type === "haul" && j.carrying)
      g.crew.jobs.splice(g.crew.jobs.indexOf(j), 1);
    else j.worker = null;
  }
}
export function danger(g: Game) {
  return (
    threatened(g, "west") ||
    threatened(g, "east") ||
    [g, g.crew.mate].some(
      (p) =>
        p &&
        p.vitals.health > 0 &&
        (p.vitals.health <= 20 ||
          p.vitals.water <= 20 ||
          p.vitals.oxygen <= 20),
    )
  );
}
