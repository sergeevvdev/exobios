import { fromView, type Point } from "./world.ts";
export const items = ["oxygen", "water", "health"] as const;
export type Item = (typeof items)[number];
export const supplies = {
  oxygen: { name: "Баллон", label: "Кислород", amount: 35, color: "#98ccff" },
  water: { name: "Водяной плод", label: "Вода", amount: 40, color: "#73decd" },
  health: { name: "Аптечка", label: "Здоровье", amount: 30, color: "#ffa28a" },
};
export const stackLimit = 4;
export const reach = 1.65;
export type Pickup = Point & { id: string; item: Item | "alloy" };

// Stable IDs are persisted. Moving a prop must not respawn collected supplies.
function place(
  item: Pickup["item"],
  positions: [string, number, number][],
): Pickup[] {
  return positions.map(([id, u, v]) => ({ id, item, ...fromView(u, v) }));
}
export const pickups = [
  ...place("alloy", [
    ["a1", -0.35, -2.1],
    ["a2", -1.3, 2],
    ["a3", 2.6, 2.1],
    ["a4", 6, 1],
    ["a5", -7, 1],
    ["a6", -3, -5],
    ["a7", 11, -4],
    ["a8", 7, 10],
  ]),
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
