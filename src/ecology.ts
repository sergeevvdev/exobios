import { fromView } from "./world.ts";

export const veins = {
  west: { ...fromView(-1.6, -0.9), name: "Западная жила" },
  east: { ...fromView(4.4, -0.54), name: "Восточная жила" },
};
export type Zone = keyof typeof veins;
export const zones: Zone[] = ["west", "east"];
export const radius = 0.5;
export const reserve = 18;
export const reactions = [
  { name: "Покой", seconds: 1.5 },
  { name: "Волокна", seconds: 2.25 },
  { name: "Панцирь", seconds: 5 },
] as const;
type Stage = 0 | 1 | 2;
type Cell = { exposure: number; memory: number; stage: Stage; mined: number };
export type Ecology = Record<Zone, Cell>;
function resting(): Cell {
  return { exposure: 0, memory: 0, stage: 0, mined: 0 };
}
export function freshEcology(): Ecology {
  return { west: resting(), east: resting() };
}

// Memory amplifies fresh mechanical exposure but cannot trigger a response on its own.
// Different entry and exit thresholds keep the growth from flickering.
const tuning = {
  exposureLimit: 4,
  exposureLoss: 0.1,
  learningThreshold: 1.5,
  learning: 0.19,
  memoryLoss: 0.001,
  sensitivity: 1.6,
  fibers: { enter: 1.65, exit: 1.05 },
  shell: { enter: 4.55, exit: 2.95 },
};
function response(c: Cell): Stage {
  const value = c.exposure * (1 + tuning.sensitivity * c.memory);
  if (value >= (c.stage === 2 ? tuning.shell.exit : tuning.shell.enter))
    return 2;
  if (value >= (c.stage === 0 ? tuning.fibers.enter : tuning.fibers.exit))
    return 1;
  return 0;
}

export function settle(ecology: Ecology, seconds: number) {
  for (const zone of zones) {
    const c = ecology[zone];
    if (!c.exposure && !c.memory) continue;
    c.exposure = Math.max(0, c.exposure - seconds * tuning.exposureLoss);
    c.memory = Math.max(0, c.memory - seconds * tuning.memoryLoss);
    c.stage = response(c);
  }
}

// One completed extraction produces one unit of alloy and one local impulse.
export function extract(c: Cell, quiet = false) {
  if (c.mined >= reserve) return false;
  c.mined++;
  c.exposure = Math.min(tuning.exposureLimit, c.exposure + (quiet ? 0.25 : 1));
  if (c.exposure >= tuning.learningThreshold)
    c.memory = Math.min(1, c.memory + tuning.learning);
  c.stage = response(c);
  return true;
}

function within(n: unknown, max: number): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max;
}
export function restoreEcology(raw: unknown): Ecology | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const ecology = freshEcology();
  for (const zone of zones) {
    const value = (raw as Record<string, unknown>)[zone];
    if (!value || typeof value !== "object" || Array.isArray(value))
      return null;
    const { exposure, memory, stage, mined } = value as Record<string, unknown>;
    if (
      !within(mined, reserve) ||
      !Number.isInteger(mined) ||
      !within(exposure, Math.min(mined, tuning.exposureLimit)) ||
      !within(memory, Math.min(1, Math.max(0, mined - 1) * tuning.learning)) ||
      (stage !== 0 && stage !== 1 && stage !== 2)
    )
      return null;
    const c = { exposure, memory, stage, mined } satisfies Cell;
    if (response(c) !== stage) return null;
    ecology[zone] = c;
  }
  return ecology;
}
