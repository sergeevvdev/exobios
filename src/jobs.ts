import {
  alloy,
  capacity,
  covered,
  distance,
  siteError,
  specs,
  stored,
  type Kind,
} from "./base.ts";
import {
  member,
  other,
  maxJobs,
  type Order,
  type Job,
  type Id,
} from "./crew.ts";
import { extract, reactions, reserve, veins, type Zone } from "./ecology.ts";
import { route } from "./navigation.ts";
import { pickups, stackLimit } from "./supplies.ts";
import type { Game } from "./survival.ts";
import { step, type Point } from "./world.ts";

export function buildError(g: Game, kind: Kind, p: Point) {
  if (g.base.sites[kind]) return "Перенос доступен в режиме персонажа";
  if (distance(p, g.player) < specs[kind].r + 0.4) return "На площадке человек";
  return siteError(g, kind, p);
}
export function enqueue(g: Game, order: Order) {
  const jobs = g.crew.jobs;
  if (!g.crew.mate || !g.vitals.health || jobs.length >= maxJobs) return false;
  if (order.type === "build") {
    if (
      buildError(g, order.kind, order.point) ||
      jobs.some(
        (j) =>
          j.type === "build" &&
          (j.kind === order.kind ||
            distance(j.point, order.point) <
              specs[j.kind].r + specs[order.kind].r + 0.72),
      )
    )
      return false;
  } else if (order.type === "mine") {
    if (
      !Number.isInteger(order.remaining) ||
      order.remaining < 1 ||
      order.remaining > 4 ||
      covered(g, order.zone) ||
      g.ecology[order.zone].mined === reserve ||
      jobs.some((j) => j.type === "mine" && j.zone === order.zone)
    )
      return false;
  } else if (
    order.carrying ||
    !pickups.some((p) => p.id === order.id && p.item !== "alloy") ||
    !g.base.sites.depot ||
    g.taken.includes(order.id) ||
    jobs.some((j) => j.type === "haul" && j.id === order.id)
  )
    return false;
  const task =
    order.type === "mine"
      ? {
          ...order,
          remaining: Math.min(
            order.remaining,
            reserve - g.ecology[order.zone].mined,
          ),
        }
      : order;
  jobs.push({ ...task, worker: null, progress: 0 });
  return true;
}
export function mineOrder(zone: Zone): Order {
  return { type: "mine", zone, remaining: 4 };
}
export function nextSupply(g: Game) {
  const depot = g.base.sites.depot;
  if (!depot) return;
  return pickups
    .filter(
      (p) =>
        p.item !== "alloy" &&
        !g.taken.includes(p.id) &&
        !g.crew.jobs.some((j) => j.type === "haul" && j.id === p.id),
    )
    .reduce<(typeof pickups)[number] | undefined>(
      (best, p) =>
        !best || distance(p, depot) < distance(best, depot) ? p : best,
      undefined,
    );
}
export function cancel(g: Game, j: Job) {
  const i = g.crew.jobs.indexOf(j);
  if (i >= 0) g.crew.jobs.splice(i, 1);
}
export function promote(g: Game, j: Job) {
  if (!g.crew.jobs.includes(j)) return;
  cancel(g, j);
  g.crew.jobs.unshift(j);
}
export function target(g: Game, j: Job) {
  if (j.type === "build") return j.point;
  if (j.type === "mine") return veins[j.zone];
  return j.carrying ? g.base.sites.depot : pickups.find((p) => p.id === j.id);
}
export function blocked(g: Game, j: Job) {
  if (j.type === "build") {
    if (alloy(g) < specs[j.kind].cost) return "Ждёт сплав";
    return buildError(g, j.kind, j.point);
  }
  if (j.type === "mine") return covered(g, j.zone) ? "Жила перекрыта" : "";
  if (!g.base.sites.depot) return "Нужен склад";
  if (stored(g) >= capacity) return "Склад заполнен";
  return "";
}
export function obsolete(g: Game, j: Job) {
  if (j.type === "mine") return g.ecology[j.zone].mined >= reserve;
  if (j.type === "build") return !!g.base.sites[j.kind];
  const p = pickups.find((p) => p.id === j.id);
  if (!p || p.item === "alloy") return true;
  if (!j.carrying) return g.taken.includes(j.id);
  return j.worker === null || !member(g, j.worker)?.bag[p.item];
}
type Path = {
  last: Point;
  target: Point;
  sites: Point[];
  path: Point[] | null;
};
const paths = new WeakMap<object, Map<Point, Path>>();
export function noRoute(j: Job) {
  const byPerson = paths.get(j);
  return (
    !!byPerson &&
    j.worker === null &&
    [...byPerson.values()].every((p) => !p.path)
  );
}
function walk(g: Game, j: Job, start: Point, to: Point) {
  const min = j.type === "build" ? specs[j.kind].r + 0.42 : 0;
  const reach =
    j.type === "build" ? min + 0.78 : j.type === "mine" ? 1.72 : 1.55;
  return approach(g, j, start, to, reach, min);
}
export function approach(
  g: Game,
  j: object,
  start: Point,
  to: Point,
  reach: number,
  min = 0,
) {
  const d = distance(start, to);
  if (d >= min && d <= reach) return "ready";
  const sites = Object.values(g.base.sites);
  let byPerson = paths.get(j);
  if (!byPerson) {
    byPerson = new Map();
    paths.set(j, byPerson);
  }
  let cached = byPerson.get(start);
  if (
    !cached ||
    cached.target !== to ||
    distance(start, cached.last) > 1e-8 ||
    cached.sites.length !== sites.length ||
    sites.some((site, i) => site !== cached!.sites[i])
  ) {
    cached = {
      last: { ...start },
      target: to,
      sites,
      path: route(g, start, to, reach, min),
    };
    byPerson.set(start, cached);
  }
  const path = cached.path;
  if (!path) return "blocked";
  const next = path[0];
  if (!next) {
    byPerson.delete(start);
    return "moving";
  }
  const length = distance(next, start),
    speed = step * 2.7;
  if (length <= speed) {
    Object.assign(start, next);
    path.shift();
  } else {
    start.x += ((next.x - start.x) * speed) / length;
    start.z += ((next.z - start.z) * speed) / length;
  }
  Object.assign(cached.last, start);
  return "moving";
}

// Work is credited only at the destination. Orders above blocked jobs can be
// reprioritised without erasing partial work or transferring a carried item.
function perform(g: Game, j: Job, id: Id) {
  const person = member(g, id)!;
  const duration =
    j.type === "mine"
      ? reactions[g.ecology[j.zone].stage].seconds
      : j.type === "build"
        ? 3
        : 0.55;
  j.progress += step / duration;
  if (j.progress < 1 - 1e-10) return false;
  j.progress = 0;
  if (j.type === "mine") {
    const cell = g.ecology[j.zone];
    if (extract(cell, g.field.quiet)) j.remaining--;
    if (j.remaining && cell.mined < reserve) return true;
  } else if (j.type === "build") {
    g.base.sites[j.kind] = { ...j.point };
  } else {
    const p = pickups.find((p) => p.id === j.id)!;
    if (p.item === "alloy") return false;
    if (!j.carrying) {
      g.taken.push(j.id);
      person.bag[p.item]++;
      j.carrying = true;
      return true;
    }
    person.bag[p.item]--;
    g.base.stock[p.item]++;
  }
  cancel(g, j);
  return true;
}

export function workStep(g: Game, colony: boolean, resting = false) {
  const { jobs } = g.crew;
  if (!jobs.length || !g.vitals.health) return false;
  let changed = false;
  const available: Id[] = [];
  if (!resting && g.crew.mate?.vitals.health) available.push(other(g));
  if (colony) available.push(g.crew.active);
  // Do not assign a second delivery to someone carrying a parcel.
  const carriers = new Set(
    jobs.filter((j) => j.type === "haul" && j.carrying).map((j) => j.worker),
  );
  for (const j of [...jobs]) {
    if (obsolete(g, j)) {
      cancel(g, j);
      changed = true;
      continue;
    }
    const carrying = j.type === "haul" && j.carrying;
    const previous = j.worker;
    if (!carrying) j.worker = null;
    if (blocked(g, j)) continue;
    const to = target(g, j)!;
    const candidates = available.filter((id) =>
      carrying ? id === previous : !carriers.has(id),
    );
    if (previous !== null && candidates.includes(previous))
      candidates.sort(
        (a, b) => Number(b === previous) - Number(a === previous),
      );
    for (const id of candidates) {
      const person = member(g, id)!;
      if (j.type === "haul" && !j.carrying) {
        const p = pickups.find((p) => p.id === j.id)!;
        if (p.item === "alloy" || person.bag[p.item] >= stackLimit) continue;
      }
      const status = walk(g, j, person.player, to);
      if (status === "blocked") continue;
      available.splice(available.indexOf(id), 1);
      j.worker = id;
      if (status === "ready" && perform(g, j, id)) changed = true;
      break;
    }
  }
  return changed;
}
