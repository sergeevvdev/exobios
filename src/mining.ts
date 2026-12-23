import { covered, distance } from "./base.ts";
import {
  extract,
  reactions,
  reserve,
  veins,
  zones,
  type Zone,
} from "./ecology.ts";
import type { Game } from "./survival.ts";

export const drillReach = 2.15;
export function inReach(game: Game) {
  if (!game.vitals.health) return;
  return zones.find(
    (zone) =>
      distance(game.player, veins[zone]) <= drillReach && !covered(game, zone),
  );
}

// Incomplete work belongs to the current input gesture, never to the saved stock.
export class Drill {
  zone: Zone | undefined;
  progress = 0;
  cancel() {
    this.zone = undefined;
    this.progress = 0;
  }
  step(game: Game, held: boolean, dt: number) {
    const zone = held ? inReach(game) : undefined;
    if (!zone || game.ecology[zone].mined >= reserve) {
      this.cancel();
      return;
    }
    if (this.zone !== zone) {
      this.cancel();
      this.zone = zone;
    }
    const cell = game.ecology[zone];
    this.progress += dt / reactions[cell.stage].seconds;
    if (this.progress < 1 - 1e-10) return;
    this.progress = 0;
    if (extract(cell, game.field.quiet)) {
      if (cell.mined === reserve) this.cancel();
      return zone;
    }
  }
}
