import test from "node:test";
import assert from "node:assert/strict";
import {
  newGame,
  advance,
  restore,
  collect,
  pickups,
} from "../src/survival.ts";
import { travel, toggleRig } from "../src/regions.ts";
import { fromView, step } from "../src/world.ts";
import { alloy, placeModule } from "../src/base.ts";
import { route } from "../src/navigation.ts";
import { rescue } from "../src/crew.ts";
import { enqueue, mineOrder } from "../src/jobs.ts";
function run(g, n) {
  for (let i = 0; i < 60 * n; i++) advance(g, step);
}
function reload(g) {
  const copy = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(copy, g);
  return copy;
}
function rig() {
  const g = newGame();
  assert.equal(toggleRig(g), false);
  assert.ok(travel(g));
  assert.equal(toggleRig(g), false);
  g.player = fromView(2, -1);
  assert.ok(toggleRig(g));
  return g;
}
test("a shipment arrives once after reload, spends a real deposit and supports construction", () => {
  const g = rig();
  run(g, 5);
  assert.equal(alloy(g), 0);
  assert.equal(g.ecology.east.mined, 1);
  assert.ok(travel(g));
  assert.equal(alloy(g), 0);
  const copy = reload(g);
  run(copy, 4);
  assert.equal(alloy(copy), 1);
  run(copy, 6);
  assert.equal(alloy(copy), 2);
  assert.equal(copy.ecology.east.mined, 0);
  assert.ok(copy.world.other.ecology.east.memory > 0);
  assert.ok(placeModule(copy, "depot", { x: 1.5, z: 1 }));
  assert.equal(alloy(copy), 0);
  travel(copy);
  assert.equal(copy.base.sites.depot, undefined);
  assert.equal(alloy(copy), 0);
  travel(copy);
  assert.ok(reload(copy).base.sites.depot);
});
test("finite output and rejected counterfeit freight", () => {
  const g = rig();
  travel(g);
  run(g, 210);
  assert.equal(alloy(g), 18);
  assert.equal(g.world.station.running, false);
  reload(g);
  for (const patch of [
    { delivered: 19 },
    { flight: 1 },
    { progress: -1 },
    { produced: 20 },
  ]) {
    const bad = structuredClone(g);
    Object.assign(bad.world.station, patch);
    assert.equal(restore(bad), null);
  }
});
test("v5 inventory migrates, supplies cannot be cloned and all reef pickups are reachable", () => {
  const g = newGame();
  collect(g, "o1");
  delete g.world;
  g.version = 5;
  const copy = restore(g);
  travel(copy);
  for (const p of pickups) assert.ok(route(copy, copy.player, p, 1.45), p.id);
  assert.ok(collect(copy, "o1"));
  travel(copy);
  assert.equal(copy.bag.oxygen, 2);
  assert.equal(collect(copy, "o1"), false);
  reload(copy);
  copy.bag.oxygen = 3;
  assert.equal(restore(copy), null);
});
test("the crew travels together, pending jobs stay on their map", () => {
  const g = newGame();
  g.player = fromView(0, -2.8);
  rescue(g);
  assert.ok(travel(g));
  assert.ok(g.crew.mate);
  assert.ok(enqueue(g, mineOrder("west")));
  assert.equal(travel(g), false);
  reload(g);
});
