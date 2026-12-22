import { freshEcology, restoreEcology, settle } from "./ecology.ts";
import { rocks } from "./world.ts";
import {
  items,
  pickups,
  reach,
  stackLimit,
  supplies,
  type Item,
  type Pickup,
} from "./supplies.ts";
import { emptyBase, inside, powered, restoreBase } from "./base.ts";
export * from "./supplies.ts";
const rates = { oxygen: 0.28, water: 0.18, suffocation: 2, dehydration: 1 };
export function newGame() {
  return {
    version: 3 as const,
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
  const v = game.vitals;
  if (v.health <= 0) return;
  settle(game.ecology, seconds);
  if (inside(game) && powered(game)) {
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
    (raw.version !== 1 && raw.version !== 2 && raw.version !== 3) ||
    !record(raw.player) ||
    !record(raw.vitals) ||
    !record(raw.bag)
  )
    return null;
  const { x, z } = raw.player;
  if (!bounded(x, -25, 25) || !bounded(z, -25, 25)) return null;
  if (rocks.some((r) => Math.hypot(x - r.x, z - r.z) < r.r)) return null;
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
  if (raw.version === 3) {
    const ecology = restoreEcology(raw.ecology);
    if (!ecology) return null;
    result.ecology = ecology;
  }
  if (raw.version !== 1 && !restoreBase(result, raw.base)) return null;
  for (const key of items) {
    const held = raw.bag[key],
      level = raw.vitals[key];
    const found = pickups.filter(
      (p) => p.item === key && ids.includes(p.id),
    ).length;
    if (
      !bounded(held, 0, Math.min(found - result.base.stock[key], stackLimit)) ||
      !Number.isInteger(held) ||
      !bounded(level, 0, 100)
    )
      return null;
    result.bag[key] = held;
    result.vitals[key] = level;
  }
  return result;
}
