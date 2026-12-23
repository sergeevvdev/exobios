import { distance, powered, covered } from "./base.ts";
import { veins, zones, type Zone } from "./ecology.ts";
import type { Game } from "./survival.ts";
export const range = 2.65;
const sentinel = () => ({ charge: 0, repelled: 0, resistance: 0 });
export function field() {
  return {
    fibers: false,
    armor: false,
    quiet: false,
    ammo: 6,
    west: sentinel(),
    east: sentinel(),
  };
}
export function near(g: Game) {
  return zones.find(
    (z) => !covered(g, z) && distance(g.player, veins[z]) <= range,
  );
}
export function threatened(g: Game, z: Zone) {
  if (g.ecology[z].stage !== 2 || g.field[z].repelled > 0 || covered(g, z))
    return false;
  return [g, g.crew.mate].some((p) => p && exposed(g, z, p));
}
function exposed(g: Game, z: Zone, p: Pick<Game, "player" | "vitals">) {
  const home = g.base.sites.shelter;
  return (
    !!p.vitals.health &&
    distance(p.player, veins[z]) <= range &&
    !(home && powered(g) && distance(home, p.player) <= 1.32)
  );
}
export function defend(g: Game, seconds: number) {
  for (const z of zones) {
    const s = g.field[z];
    s.repelled = Math.max(0, s.repelled - seconds);
    if (!threatened(g, z)) {
      s.charge = 0;
      continue;
    }
    s.charge += seconds;
    if (s.charge < 3 - 1e-9) continue;
    s.charge = 0;
    s.repelled = 14;
    for (const p of [g, g.crew.mate])
      if (p && exposed(g, z, p))
        p.vitals.health = Math.max(
          0,
          p.vitals.health - (g.field.armor ? 3 : 10),
        );
  }
}
export function action(g: Game, key: string) {
  const f = g.field,
    z = near(g);
  if (!g.vitals.health) return;
  if (key === "KeyV") {
    if (!f.fibers) return "Сначала изучите волокна";
    f.quiet = !f.quiet;
    return f.quiet ? "Мягкий рез · меньше воздействия" : "Стандартный рез";
  }
  if (!z) return "Подойдите к жиле";
  if (key === "KeyT") {
    const stage = g.ecology[z].stage;
    if (!stage) return "Нужны живые волокна · добывайте сплав";
    if (!f.fibers) {
      f.fibers = true;
      return "Образец волокон · V — мягкий рез";
    }
    if (stage === 1) return "Нужен образец панциря";
    if (f.armor) return "Защита уже установлена";
    f.armor = true;
    return "Образец панциря · защита обоих скафандров";
  }
  if (key === "KeyQ") {
    if (!threatened(g, z)) return "Нет угрозы";
    if (!f.ammo) return "Заряды закончились · отступайте";
    const s = f[z];
    f.ammo--;
    s.charge = 0;
    s.repelled = 12 - 3 * s.resistance;
    s.resistance = Math.min(3, s.resistance + 1);
    return "Страж отогнан на " + s.repelled + " с";
  }
}
export function restoreField(raw: unknown) {
  const f = field();
  if (!raw || typeof raw !== "object") return null;
  const v = raw as typeof f;
  if (!Number.isInteger(v.ammo) || v.ammo < 0 || v.ammo > 6) return null;
  f.ammo = v.ammo;
  for (const k of ["fibers", "armor", "quiet"] as const) {
    if (typeof v[k] !== "boolean") return null;
    f[k] = v[k];
  }
  if (!f.fibers && (f.armor || f.quiet)) return null;
  for (const z of zones) {
    if (!v[z]) return null;
    const { charge, repelled, resistance } = v[z];
    if (
      !Number.isFinite(charge) ||
      charge < 0 ||
      charge >= 3 ||
      !Number.isFinite(repelled) ||
      repelled < 0 ||
      repelled > 14 ||
      !Number.isInteger(resistance) ||
      resistance < 0 ||
      resistance > 3 ||
      (repelled && charge)
    )
      return null;
    f[z] = { charge, repelled, resistance };
  }
  const total = f.west.resistance + f.east.resistance;
  if (
    total > 6 - f.ammo ||
    (total < 6 - f.ammo && Math.max(f.west.resistance, f.east.resistance) < 3)
  )
    return null;
  return f;
}
