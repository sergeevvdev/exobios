import { pod, podRadius } from "./crew.ts";
import { zones, veins, radius, type Zone } from "./ecology.ts";
import { geology, type Point } from "./world.ts";
import { pickups, items, stackLimit, type Item } from "./supplies.ts";
import type { Game } from "./survival.ts";

export const kinds = ["shelter", "generator", "depot"] as const;
export type Kind = (typeof kinds)[number];
export const specs = {
  shelter: { name: "Убежище", cost: 4, r: 1.45 },
  generator: { name: "Генератор", cost: 3, r: 0.78 },
  depot: { name: "Склад", cost: 2, r: 0.8 },
};
export const powerRange = 7,
  buildRange = 6,
  capacity = 12,
  yieldPerBundle = 3;
export function emptyBase() {
  return {
    sites: {} as Partial<Record<Kind, Point>>,
    running: false,
    stock: { oxygen: 0, water: 0, health: 0 },
  };
}
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
// The alloy balance is derived, never trusted as a second saved counter.
export function alloy(g: Game) {
  const found = pickups.filter(
    (p) => p.item === "alloy" && g.taken.includes(p.id),
  ).length;
  return (
    (g.world.remote ? -g.world.station.produced : g.world.station.delivered) +
    found * yieldPerBundle +
    zones.reduce((n, id) => n + g.ecology[id].mined, 0) -
    kinds.reduce((cost, k) => cost + (g.base.sites[k] ? specs[k].cost : 0), 0)
  );
}
export function inside(g: Game) {
  const p = g.base.sites.shelter;
  return !!p && distance(g.player, p) <= 1.32;
}
export function powered(g: Game) {
  const { generator, shelter } = g.base.sites;
  return !!(
    g.base.running &&
    generator &&
    shelter &&
    distance(generator, shelter) <= powerRange
  );
}
export function nearby(g: Game) {
  let best: "generator" | "depot" | undefined;
  let limit = 2;
  for (const kind of ["generator", "depot"] as const) {
    const site = g.base.sites[kind];
    if (!site) continue;
    const d = distance(site, g.player);
    if (d <= limit) {
      limit = d;
      best = kind;
    }
  }
  return best;
}
export function toggleGenerator(g: Game) {
  if (!g.vitals.health || nearby(g) !== "generator") return false;
  g.base.running = !g.base.running;
  return true;
}
export function stored(g: Game) {
  return items.reduce((total, k) => total + g.base.stock[k], 0);
}
export function transfer(
  g: Game,
  item: Item,
  direction: "deposit" | "withdraw",
) {
  if (!g.vitals.health || nearby(g) !== "depot") return false;
  const stock = g.base.stock;
  if (direction === "deposit") {
    if (!g.bag[item] || stored(g) >= capacity) return false;
    g.bag[item]--;
    stock[item]++;
  } else {
    if (!stock[item] || g.bag[item] >= stackLimit) return false;
    stock[item]--;
    g.bag[item]++;
  }
  return true;
}

function obstruction(g: Game, kind: Kind, p: Point) {
  const r = specs[kind].r;
  if (
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    Math.max(Math.abs(p.x), Math.abs(p.z)) + r > 25
  )
    return "За границей карты";
  if (geology(g.world.remote).some((b) => distance(b, p) < b.r + r + 0.15))
    return "Мешает скала";
  if (pickups.some((b) => !g.taken.includes(b.id) && distance(b, p) < r + 0.53))
    return "Сначала соберите предметы";
  for (const k of kinds) {
    const other = g.base.sites[k];
    if (k !== kind && other && distance(p, other) < specs[k].r + r + 0.72)
      return "Слишком близко к другому модулю";
  }
  return "";
}
export function placementError(g: Game, kind: Kind, p: Point) {
  const old = g.base.sites[kind];
  if (!g.vitals.health) return "Экспедиция завершена";
  if (old && distance(old, g.player) > buildRange)
    return "Подойдите к модулю для переноса";
  if (!old && alloy(g) < specs[kind].cost) return "Недостаточно сплава";
  const d = distance(g.player, p);
  if (d > buildRange) return "Подойдите ближе";
  if (d < specs[kind].r + 0.4) return "Отойдите от места установки";
  return siteError(g, kind, p);
}
export function siteError(g: Game, kind: Kind, p: Point) {
  const landing = pod(g);
  if (landing && distance(p, landing) < specs[kind].r + podRadius + 0.3)
    return "Рядом спасательная капсула";
  const mate = g.crew.mate;
  if (mate?.vitals.health && distance(mate.player, p) < specs[kind].r + 0.4)
    return "На площадке напарник";
  if (zones.some((id) => overlaps(kind, p, id))) return "Мешает рудная жила";
  return obstruction(g, kind, p);
}
export function placeModule(g: Game, kind: Kind, p: Point) {
  if (placementError(g, kind, p)) return false;
  g.base.sites[kind] = { x: p.x, z: p.z };
  if (kind === "generator") g.base.running = false;
  return true;
}
function overlaps(k: Kind, p: Point, id: Zone) {
  return distance(p, veins[id]) < specs[k].r + radius + 0.12;
}
// Existing bases from earlier versions stay in place until the player moves them.
export function covered(g: Game, id: Zone) {
  return kinds.some((k) => {
    const p = g.base.sites[k];
    return p && overlaps(k, p, id);
  });
}
export function obstacles(g: Game) {
  const result = zones
    .filter((id) => !covered(g, id))
    .map((id) => ({ x: veins[id].x, z: veins[id].z, r: radius }));
  for (const k of ["generator", "depot"] as const) {
    const p = g.base.sites[k];
    if (p) result.push({ ...p, r: specs[k].r });
  }
  const landing = pod(g);
  if (landing) result.push({ ...landing, r: podRadius });
  return result;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
export function restoreBase(g: Game, raw: unknown) {
  if (
    !record(raw) ||
    !record(raw.sites) ||
    !record(raw.stock) ||
    typeof raw.running !== "boolean"
  )
    return false;
  if (Object.keys(raw.sites).some((k) => !kinds.some((kind) => kind === k)))
    return false;
  for (const k of kinds) {
    const value = raw.sites[k];
    if (value === undefined) continue;
    if (
      !record(value) ||
      typeof value.x !== "number" ||
      typeof value.z !== "number"
    )
      return false;
    const point = { x: value.x, z: value.z };
    if (obstruction(g, k, point)) return false;
    g.base.sites[k] = point;
  }
  if (alloy(g) < 0 || (raw.running && !g.base.sites.generator)) return false;
  for (const kind of ["generator", "depot"] as const) {
    const p = g.base.sites[kind];
    if (p && distance(p, g.player) < specs[kind].r) return false;
  }
  g.base.running = raw.running;
  for (const key of items) {
    const n = raw.stock[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return false;
    g.base.stock[key] = n;
  }
  return stored(g) <= capacity && (!!g.base.sites.depot || stored(g) === 0);
}
