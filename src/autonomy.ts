import {
  alloy,
  capacity,
  distance,
  kinds,
  powered,
  specs,
  stored,
} from "./base.ts";
import { other } from "./crew.ts";
import { approach, workStep } from "./jobs.ts";
import { items, pickups, supplies, type Item } from "./supplies.ts";
import type { Game } from "./survival.ts";
import { step, type Point } from "./world.ts";

// Only world changes persist. An unclaimed automatic errand can be replanned
// after loading, changing characters or receiving an explicit order.
type Routine = {
  status: string;
  recovering: boolean;
  cargo: Item | null;
  retry: number;
};
const routines = new WeakMap<Point, Routine>();
export function routine(p: Point) {
  let r = routines.get(p);
  if (!r) {
    r = { status: "Ожидание", recovering: false, cargo: null, retry: 0 };
    routines.set(p, r);
  }
  return r;
}

export function crewStep(g: Game, colony: boolean) {
  const m = g.crew.mate;
  if (!g.vitals.health || !m?.vitals.health) return workStep(g, colony);
  const { player, bag, vitals: v } = m;
  const r = routine(player);
  const { depot, shelter } = g.base.sites;
  const stock = g.base.stock;
  const go = (point: Point, label: string, radius = 1.45) => {
    const state = approach(g, r, player, point, radius);
    r.status = state === "blocked" ? "Нет пути" : label;
    if (state === "blocked") r.retry = 2;
    return state === "ready";
  };
  const available = () =>
    pickups
      .filter(
        (p) =>
          !g.taken.includes(p.id) &&
          !g.crew.jobs.some((j) => j.type === "haul" && j.id === p.id),
      )
      .sort((a, b) => distance(a, player) - distance(b, player));
  const carrier = g.crew.jobs.find(
    (j) => j.worker === other(g) && j.type === "haul" && j.carrying,
  );
  const need = Math.min(v.oxygen, v.water);
  if (!powered(g) || need >= 88) r.recovering = false;
  else if (need <= 32) r.recovering = true;
  const urgent = items
    .filter((k) => v[k] <= (k === "health" ? 45 : 32))
    .sort((a, b) => v[a] - v[b]);
  if (r.retry > 0) r.retry = Math.max(0, r.retry - step);
  if (r.retry <= 0 && (urgent.length || r.recovering)) {
    for (const k of urgent) {
      if (k !== "health" && r.recovering) continue;
      if (bag[k] && !carrier) {
        bag[k]--;
        v[k] = Math.min(100, v[k] + supplies[k].amount);
        if (r.cargo === k) r.cargo = null;
        r.status = "Восстановление";
        return true;
      }
    }
    if (r.recovering && shelter) {
      if (go(shelter, "В убежище", 1.14)) r.status = "Восстановление";
      if (!r.retry) return workStep(g, colony, true);
    }
    for (const k of urgent) {
      const source =
        depot && stock[k] ? depot : available().find((p) => p.item === k);
      if (!source) continue;
      if (go(source, "Ищет · " + supplies[k].name)) {
        if ("id" in source) g.taken.push(source.id as string);
        else stock[k]--;
        v[k] = Math.min(100, v[k] + supplies[k].amount);
        return true;
      }
      if (!r.retry) return workStep(g, colony, true);
    }
  }
  const changed = workStep(g, colony);
  if (colony || r.retry > 0 || g.crew.jobs.some((j) => j.worker === other(g)))
    return changed;
  if (r.cargo && !bag[r.cargo]) r.cargo = null;
  if (depot && stored(g) < capacity && r.cargo) {
    if (go(depot, "Несёт на склад")) {
      stock[r.cargo]++;
      bag[r.cargo]--;
      r.cargo = null;
      return true;
    }
    return changed;
  }
  const cost = kinds.reduce(
    (total, k) => total + (g.base.sites[k] ? 0 : specs[k].cost),
    0,
  );
  const metal = alloy(g) < cost;
  const supply = !depot || (stored(g) < 6 && !r.cargo);
  if (metal || supply) {
    const nearby = available().filter(
      (p) => distance(p, depot ?? { x: 0, z: 0 }) <= 10,
    );
    const p =
      (metal && nearby.find((p) => p.item === "alloy")) ||
      (supply &&
        nearby.find(
          (p) =>
            p.item !== "alloy" &&
            (depot ? bag[p.item] < 4 && stock[p.item] < 2 : !bag[p.item]),
        ));
    if (p) {
      if (
        go(
          p,
          p.item === "alloy"
            ? "Собирает сплав"
            : "Сбор · " + supplies[p.item].name,
        )
      ) {
        g.taken.push(p.id);
        if (p.item !== "alloy") {
          bag[p.item]++;
          if (depot) r.cargo = p.item;
        }
        return true;
      }
      return changed;
    }
  }
  if (shelter && powered(g)) {
    if (go(shelter, "Возвращается", 1.15)) r.status = "На базе";
    return changed;
  } else r.status = "Ожидание";
  r.retry = 1;
  return changed;
}
