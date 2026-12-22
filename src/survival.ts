import { fromView, rocks, type Point } from "./world.ts";

export const items = ["oxygen", "water", "health"] as const;
export type Item = (typeof items)[number];
export const supplies = {
  oxygen: { name: "Баллон", label: "Кислород", amount: 35, color: "#98ccff" },
  water: { name: "Водяной плод", label: "Вода", amount: 40, color: "#73decd" },
  health: { name: "Аптечка", label: "Здоровье", amount: 30, color: "#ffa28a" },
};
export const stackLimit = 4;
export const reach = 1.65;
const rates = { oxygen: 0.28, water: 0.18, suffocation: 2, dehydration: 1 };
export type Pickup = Point & { id: string; item: Item };

// Stable IDs are persisted. Moving a prop must not respawn collected supplies.
function place(item: Item, positions: [string, number, number][]): Pickup[] {
  return positions.map(([id, u, v]) => ({ id, item, ...fromView(u, v) }));
}
export const pickups = [
  ...place("oxygen", [
    ["o1", 1.25, 0.5],
    ["o2", -5, -6],
    ["o3", -7, 6],
    ["o4", 10, 7],
    ["o5", 1, -13],
    ["o6", -16, 1],
    ["o7", 21, -4],
    ["o8", 0, 16],
    ["o9", 7, -17],
    ["o10", -12, 16],
  ]),
  ...place("water", [
    ["w1", -3, 1.3],
    ["w2", 6, -8],
    ["w3", -11, 0],
    ["w4", 4, 8],
    ["w5", -10, 9],
    ["w6", 14, 14],
    ["w7", -5, -12],
    ["w8", 9, 1],
  ]),
  ...place("health", [
    ["h1", 4, 1],
    ["h2", -10, -10],
    ["h3", 8, 14],
    ["h4", -13, -11],
  ]),
];

export function newGame() {
  return {
    version: 1 as const,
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
  if (!p || p.id !== id || game.bag[p.item] >= stackLimit) return false;
  game.bag[p.item]++;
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
    raw.version !== 1 ||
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
  if (!ids.every((id) => pickups.some((p) => p.id === id))) return null;
  const result = newGame();
  result.player = { x, z };
  result.taken = [...ids];
  for (const key of items) {
    const held = raw.bag[key],
      level = raw.vitals[key];
    const found = pickups.filter(
      (p) => p.item === key && ids.includes(p.id),
    ).length;
    if (
      !bounded(held, 0, Math.min(found, stackLimit)) ||
      !Number.isInteger(held) ||
      !bounded(level, 0, 100)
    )
      return null;
    result.bag[key] = held;
    result.vitals[key] = level;
  }
  return result;
}
