import { field, restoreField, defend } from "./field.ts";
import {
  emptyCrew,
  landings,
  member,
  other,
  podRadius,
  release,
  switchLeader,
  maxJobs,
  type Person,
  type Job,
} from "./crew.ts";
import { freshEcology, restoreEcology, settle, zones } from "./ecology.ts";
import { regions, transit } from "./regions.ts";
import { geology } from "./world.ts";
import {
  items,
  pickups,
  reach,
  stackLimit,
  supplies,
  type Item,
  type Pickup,
} from "./supplies.ts";
import {
  emptyBase,
  powered,
  restoreBase,
  kinds,
  distance,
  specs,
} from "./base.ts";
export * from "./supplies.ts";
const rates = { oxygen: 0.28, water: 0.18, suffocation: 2, dehydration: 1 };
export function newGame() {
  return {
    version: 6 as const,
    world: regions(),
    field: field(),
    crew: emptyCrew(),
    ecology: freshEcology(),
    base: emptyBase(),
    player: { x: 0, z: 0 },
    vitals: { health: 76, oxygen: 68, water: 61 },
    bag: { oxygen: 0, water: 0, health: 0 },
    taken: [] as string[],
  };
}
export type Game = ReturnType<typeof newGame>;

export function advance(game: Game, seconds: number) {
  if (!game.vitals.health) return;
  settle(game.ecology, seconds);
  transit(game, seconds);
  defend(game, seconds);
  const { mate, active } = game.crew;
  if (mate?.vitals.health) {
    sustain(game, mate, seconds);
  }
  if (mate && !mate.vitals.health) release(game, other(game));
  sustain(game, game, seconds);
  if (!game.vitals.health) {
    release(game, active);
    if (!switchLeader(game)) game.crew.jobs = [];
  }
}
function sustain(game: Game, person: Person, seconds: number) {
  const v = person.vitals;
  const site = game.base.sites.shelter;
  if (site && distance(person.player, site) <= 1.32 && powered(game)) {
    v.oxygen = Math.min(100, v.oxygen + seconds * 4);
    v.water = Math.min(100, v.water + seconds * 2);
    return;
  }
  v.oxygen = Math.max(0, v.oxygen - rates.oxygen * seconds);
  v.water = Math.max(0, v.water - rates.water * seconds);
  const damage =
    (v.oxygen === 0 ? rates.suffocation : 0) +
    (v.water === 0 ? rates.dehydration : 0);
  v.health = Math.max(0, v.health - damage * seconds);
}

export function nearest(game: Game) {
  if (!game.vitals.health) return;
  let best: Pickup | undefined;
  let distance = reach;
  for (const p of pickups) {
    const d = Math.hypot(game.player.x - p.x, game.player.z - p.z);
    if (d <= distance && !game.taken.includes(p.id)) {
      best = p;
      distance = d;
    }
  }
  return best;
}

export function collect(game: Game, id: string) {
  const p = nearest(game);
  if (!p || p.id !== id) return false;
  if (p.item !== "alloy") {
    if (game.bag[p.item] >= stackLimit) return false;
    game.bag[p.item]++;
  }
  game.taken.push(p.id);
  return true;
}

export function use(game: Game, item: Item) {
  const v = game.vitals;
  if (!v.health || !game.bag[item] || Math.ceil(v[item]) >= 100) return false;
  game.bag[item]--;
  v[item] = Math.min(100, v[item] + supplies[item].amount);
  return true;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function bounded(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}

// Validate both imported JSON and IndexedDB, copying only known fields.
export function restore(raw: unknown): Game | null {
  if (
    !record(raw) ||
    (raw.version !== 1 &&
      raw.version !== 2 &&
      raw.version !== 3 &&
      raw.version !== 4 &&
      raw.version !== 5 &&
      raw.version !== 6) ||
    !record(raw.player) ||
    !record(raw.vitals) ||
    !record(raw.bag)
  )
    return null;
  const { x, z } = raw.player;
  if (!bounded(x, -25, 25) || !bounded(z, -25, 25)) return null;
  if (
    geology(
      raw.version === 6 && record(raw.world) && raw.world.remote === true,
    ).some((r) => Math.hypot(x - r.x, z - r.z) < r.r)
  )
    return null;
  const ids = raw.taken;
  if (
    !Array.isArray(ids) ||
    ids.length > pickups.length ||
    new Set(ids).size !== ids.length
  )
    return null;
  if (
    !ids.every((id) =>
      pickups.some(
        (p) => p.id === id && (raw.version !== 1 || p.item !== "alloy"),
      ),
    )
  )
    return null;
  const result = newGame();
  result.player = { x, z };
  result.taken = [...ids];
  // Version 1 predates construction. Only its original supply IDs are accepted above.
  // Base costs can include mined alloy, so restore the deposits first.
  if (raw.version >= 3) {
    const ecology = restoreEcology(raw.ecology);
    if (!ecology) return null;
    result.ecology = ecology;
  }
  if (raw.version === 6 && !restoreWorld(result, raw.world)) return null;
  if (raw.version !== 1 && !restoreBase(result, raw.base)) return null;
  if (raw.version >= 5) {
    const f = restoreField(raw.field);
    if (!f) return null;
    result.field = f;
  }
  if (raw.version >= 4) {
    if (!restoreCrew(result, raw.crew)) return null;
  } else {
    const index = landings.findIndex((p) => clearLanding(result, p));
    if (index < 0) return null;
    result.crew.landing = index;
  }
  for (const key of items) {
    const held = raw.bag[key],
      level = raw.vitals[key];
    const found = pickups.filter(
      (p) => p.item === key && ids.includes(p.id),
    ).length;
    if (
      !bounded(
        held,
        0,
        Math.min(
          found +
            pickups.filter(
              (p) => p.item === key && result.world.other.taken.includes(p.id),
            ).length -
            result.world.other.base.stock[key] -
            result.base.stock[key] -
            (result.crew.mate?.bag[key] ?? 0),
          stackLimit,
        ),
      ) ||
      !Number.isInteger(held) ||
      !bounded(level, 0, 100)
    )
      return null;
    result.bag[key] = held;
    result.vitals[key] = level;
  }
  if (
    !result.vitals.health &&
    (result.crew.mate?.vitals.health || result.crew.jobs.length)
  )
    return null;
  for (const j of result.crew.jobs) {
    if (j.type !== "haul" || !j.carrying) continue;
    const p = pickups.find((p) => p.id === j.id)!;
    if (
      p.item === "alloy" ||
      j.worker === null ||
      !member(result, j.worker)?.bag[p.item]
    )
      return null;
  }
  return result;
}

function clearLanding(g: Game, p: { x: number; z: number }) {
  return kinds.every((k) => {
    const site = g.base.sites[k];
    return !site || distance(p, site) >= specs[k].r + podRadius + 0.3;
  });
}
function restoreCrew(g: Game, data: unknown) {
  if (
    !record(data) ||
    (data.active !== 0 && data.active !== 1) ||
    !Array.isArray(data.jobs) ||
    data.jobs.length > maxJobs ||
    !bounded(data.landing, 0, landings.length - 1) ||
    !Number.isInteger(data.landing)
  )
    return false;
  g.crew.landing = data.landing;
  const m = data.mate;
  if (m === null)
    return (
      data.active === 0 &&
      !data.jobs.length &&
      clearLanding(
        g.world.remote ? { ...g, base: g.world.other.base } : g,
        landings[data.landing],
      )
    );
  if (!record(m) || !record(m.player) || !record(m.vitals) || !record(m.bag))
    return false;
  const { x, z } = m.player;
  if (
    !bounded(x, -25, 25) ||
    !bounded(z, -25, 25) ||
    geology(g.world.remote).some((r) => distance({ x, z }, r) < r.r)
  )
    return false;
  const mate: Person = {
    player: { x, z },
    bag: { ...g.bag },
    vitals: { ...g.vitals },
  };
  for (const k of items) {
    const held = m.bag[k],
      level = m.vitals[k];
    if (
      !bounded(held, 0, stackLimit) ||
      !Number.isInteger(held) ||
      !bounded(level, 0, 100)
    )
      return false;
    mate.bag[k] = held;
    mate.vitals[k] = level;
  }
  for (const k of ["generator", "depot"] as const) {
    const site = g.base.sites[k];
    if (site && mate.vitals.health && distance(mate.player, site) < specs[k].r)
      return false;
  }
  g.crew.active = data.active;
  g.crew.mate = mate;
  const targets = new Set<string>(),
    workers = new Set<number>();
  for (const raw of data.jobs) {
    if (!record(raw)) return false;
    const { type, worker, progress } = raw;
    if (
      !bounded(progress, 0, 1) ||
      progress === 1 ||
      (worker !== null && worker !== 0 && worker !== 1)
    )
      return false;
    if (worker !== null) {
      if (workers.has(worker) || !member(g, worker)?.vitals.health)
        return false;
      workers.add(worker);
    }
    let job: Job;
    let key: string;
    if (type === "mine") {
      const zone = zones.find((z) => z === raw.zone);
      if (
        !zone ||
        !bounded(raw.remaining, 1, 4) ||
        !Number.isInteger(raw.remaining)
      )
        return false;
      job = { type, zone, remaining: raw.remaining, worker, progress };
      key = zone;
    } else if (type === "build") {
      const kind = kinds.find((k) => k === raw.kind);
      if (!kind || !record(raw.point)) return false;
      const { x, z } = raw.point;
      if (!bounded(x, -25, 25) || !bounded(z, -25, 25)) return false;
      job = { type, kind, point: { x, z }, worker, progress };
      key = kind;
    } else if (type === "haul") {
      const p = pickups.find((p) => p.id === raw.id);
      if (
        !p ||
        p.item === "alloy" ||
        typeof raw.carrying !== "boolean" ||
        !g.base.sites.depot ||
        (raw.carrying && !g.taken.includes(p.id))
      )
        return false;
      job = { type, id: p.id, carrying: raw.carrying, worker, progress };
      key = p.id;
    } else return false;
    if (targets.has(key)) return false;
    targets.add(key);
    g.crew.jobs.push(job);
  }
  return true;
}

function restoreWorld(g: Game, raw: unknown) {
  if (
    !record(raw) ||
    typeof raw.remote !== "boolean" ||
    !record(raw.station) ||
    !record(raw.other)
  )
    return false;
  const { running, progress, produced, delivered, flight } = raw.station;
  const { taken } = raw.other;
  const ecology = restoreEcology(raw.other.ecology),
    f = restoreField(raw.other.field);
  if (
    !ecology ||
    !f ||
    !Array.isArray(taken) ||
    new Set(taken).size !== taken.length ||
    !taken.every((id) => pickups.some((p) => p.id === id))
  )
    return false;
  const limit = (raw.remote ? g.ecology : ecology).east.mined;
  if (
    typeof running !== "boolean" ||
    !bounded(progress, 0, 1) ||
    progress === 1 ||
    !bounded(produced, 0, limit) ||
    !Number.isInteger(produced) ||
    !bounded(delivered, 0, produced) ||
    !Number.isInteger(delivered) ||
    !bounded(flight, 0, 4) ||
    produced - delivered !== Number(flight > 0)
  )
    return false;
  g.world.remote = raw.remote;
  g.world.station = { running, progress, produced, delivered, flight };
  const other = newGame();
  other.player = { x: 100, z: 100 };
  other.world.remote = !raw.remote;
  other.world.station = g.world.station;
  other.taken = [...taken];
  other.ecology = ecology;
  if (!restoreBase(other, raw.other.base)) return false;
  g.world.other = { base: other.base, ecology, taken: other.taken, field: f };
  return true;
}
