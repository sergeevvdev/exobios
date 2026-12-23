import test from "node:test";
import assert from "node:assert/strict";
import { advance, newGame, restore } from "../src/survival.ts";
import { rescue, switchLeader } from "../src/crew.ts";
import { crewStep } from "../src/autonomy.ts";
import { alloy, stored } from "../src/base.ts";
import { enqueue, mineOrder } from "../src/jobs.ts";
import { fromView, step } from "../src/world.ts";

function team() {
  const g = newGame();
  g.player = fromView(0, -2.8);
  assert.ok(rescue(g));
  return g;
}
function run(g, seconds) {
  for (let i = 0; i < seconds / step; i++) {
    advance(g, step);
    crewStep(g, false);
  }
}
test("idle partner supplies the base without moving the hero or disturbing veins", () => {
  const g = team(),
    start = { ...g.player };
  run(g, 35);
  assert.equal(alloy(g), 9);
  assert.deepEqual(g.player, start);
  assert.deepEqual(g.ecology, newGame().ecology);
  assert.deepEqual(restore(g), g);
  assert.equal(g.crew.jobs.length, 0);
});
test("manual job preempts gathering, control swap frees the previous hero", () => {
  const g = team();
  enqueue(g, mineOrder("west"));
  run(g, 4);
  assert.ok(alloy(g) > 0);
  assert.equal(g.taken.length, 0);
  switchLeader(g);
  const start = { ...g.player };
  run(g, 20);
  assert.deepEqual(g.player, start);
  assert.equal(g.ecology.west.mined, 4);
});
test("low oxygen interrupts work until shelter restores both levels", () => {
  const g = team();
  g.taken.push("a1", "a2", "a3", "o1");
  g.base.sites = {
    shelter: { x: 2.75, z: -0.25 },
    generator: { x: -1.5, z: -1 },
  };
  g.base.running = true;
  g.crew.mate.vitals.oxygen = 20;
  enqueue(g, mineOrder("west"));
  run(g, 15);
  assert.equal(g.ecology.west.mined, 0);
  assert.ok(g.crew.mate.vitals.oxygen > 30);
  run(g, 30);
  assert.ok(g.crew.mate.vitals.oxygen > 80);
  assert.equal(g.ecology.west.mined, 4);
  assert.deepEqual(restore(g), g);
});
test("delivery and treatment conserve physical supplies", () => {
  const g = team();
  g.taken.push("a1", "a2", "a3");
  g.base.sites.depot = { x: 1.5, z: 1 };
  run(g, 45);
  assert.ok(stored(g) > 0);
  assert.deepEqual(restore(g), g);
  g.crew.mate.vitals.health = 25;
  run(g, 15);
  assert.ok(g.crew.mate.vitals.health > 45);
  assert.deepEqual(restore(g), g);
});
