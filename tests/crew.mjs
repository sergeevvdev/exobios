import test from "node:test";
import assert from "node:assert/strict";
import { advance, restore, newGame, collect } from "../src/survival.ts";
import { rescue, pod, danger, switchLeader } from "../src/crew.ts";
import {
  enqueue,
  workStep,
  mineOrder,
  cancel,
  promote,
  nextSupply,
} from "../src/jobs.ts";
import { step, rocks, fromView } from "../src/world.ts";
import {
  alloy,
  obstacles,
  distance,
  placeModule,
  stored,
} from "../src/base.ts";
import { Drill } from "../src/mining.ts";
import { route } from "../src/navigation.ts";
function rescued() {
  const g = newGame();
  assert.equal(rescue(g), false);
  g.player = fromView(0, -2.8);
  assert.equal(rescue(g), true);
  assert.equal(rescue(g), false);
  assert.equal(pod(g), null);
  return g;
}
function run(g, t, colony = true) {
  for (let i = 0; i < Math.round(t / step); i++) {
    advance(g, step);
    workStep(g, colony);
  }
}
function reload(g) {
  const copy = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(copy, g);
  return copy;
}
test("legacy saves get one accessible rescue capsule, active crew retain private inventory and needs", () => {
  const g = newGame();
  g.version = 3;
  delete g.crew;
  const old = restore(g);
  assert.deepEqual(old, newGame());
  const team = rescued();
  team.player = { x: 0, z: 0 };
  assert.equal(collect(team, "o1"), true);
  assert.ok(switchLeader(team));
  assert.equal(team.bag.oxygen, 0);
  assert.equal(team.crew.mate.bag.oxygen, 1);
  run(team, 1);
  assert.ok(team.vitals.oxygen < 92 && team.crew.mate.vitals.oxygen < 68);
  reload(team);
  assert.ok(switchLeader(team));
  assert.equal(team.bag.oxygen, 1);
});
test("two miners work concurrently around solids, a manual hero can mine alongside their partner", () => {
  const g = rescued();
  assert.ok(enqueue(g, mineOrder("west")));
  assert.ok(enqueue(g, mineOrder("east")));
  assert.equal(enqueue(g, mineOrder("west")), false);
  run(g, 1);
  assert.deepEqual(
    g.crew.jobs.map((j) => j.worker),
    [1, 0],
  );
  const copy = reload(g);
  run(copy, 14);
  assert.equal(copy.crew.jobs.length, 0);
  assert.equal(alloy(copy), 8);
  assert.equal(copy.ecology.east.stage, 2);
  assert.equal(copy.ecology.west.stage, 2);
  const team = rescued();
  team.player = { x: 0, z: 0 };
  const drill = new Drill();
  enqueue(team, mineOrder("east"));
  for (let i = 0; i < 600; i++) {
    run(team, step, false);
    drill.step(team, true, step);
  }
  assert.equal(team.ecology.west.mined, 4);
  assert.equal(team.ecology.east.mined, 4);
});
test("priorities interrupt work, cancellation preserves completed units and the remaining task resumes", () => {
  const g = rescued();
  enqueue(g, mineOrder("west"));
  enqueue(g, mineOrder("east"));
  run(g, 3, false);
  const [west, east] = g.crew.jobs;
  assert.equal(west.worker, 1);
  promote(g, east);
  run(g, step, false);
  assert.equal(east.worker, 1);
  assert.equal(west.worker, null);
  const n = g.ecology.east.mined;
  cancel(g, east);
  run(g, 14, false);
  assert.equal(g.ecology.east.mined, n);
  assert.equal(g.ecology.west.mined, 4);
});
test("a blocked blueprint waits for alloy, gets built and paid once, removal is free", () => {
  const g = rescued();
  const plan = { type: "build", kind: "depot", point: { x: 1.5, z: 1 } };
  assert.ok(enqueue(g, plan));
  cancel(g, g.crew.jobs[0]);
  assert.equal(alloy(g), 0);
  assert.ok(enqueue(g, plan));
  assert.ok(enqueue(g, mineOrder("west")));
  run(g, 1);
  assert.equal(g.crew.jobs[0].worker, null);
  run(g, 15);
  assert.deepEqual(g.base.sites.depot, plan.point);
  assert.equal(alloy(g), 2);
  assert.equal(enqueue(g, plan), false);
  reload(g);
});
function delivery() {
  const g = rescued();
  g.taken.push("a1");
  assert.ok(placeModule(g, "depot", { x: 1.5, z: 1 }));
  const id = "w1";
  assert.ok(nextSupply(g));
  assert.ok(enqueue(g, { type: "haul", id, carrying: false }));
  for (let i = 0; i < 900 && !g.crew.jobs[0]?.carrying; i++) run(g, step);
  assert.equal(g.crew.jobs[0]?.carrying, true);
  assert.equal(g.crew.mate.bag.water, 1);
  return g;
}
test("cargo is physically collected, delivery survives reload, cancellation keeps one copy", () => {
  const g = delivery();
  const copy = reload(g);
  run(copy, 8);
  assert.equal(copy.crew.mate.bag.water, 0);
  assert.equal(stored(copy), 1);
  assert.equal(copy.base.stock.water, 1);
  assert.equal(copy.crew.jobs.length, 0);
  reload(copy);
  cancel(g, g.crew.jobs[0]);
  run(g, 4);
  assert.equal(stored(g), 0);
  assert.equal(g.crew.mate.bag.water, 1);
  assert.equal(enqueue(g, { type: "haul", id: "w1", carrying: false }), false);
  reload(g);
});
test("death reassigns unfinished work, transfers control to a living member and ends only after both die", () => {
  const g = rescued();
  enqueue(g, mineOrder("west"));
  enqueue(g, mineOrder("east"));
  run(g, 1);
  g.vitals.oxygen = 0;
  g.vitals.health = 0.01;
  assert.equal(danger(g), true);
  run(g, step);
  assert.equal(g.crew.active, 1);
  assert.equal(g.crew.mate.vitals.health, 0);
  assert.ok(g.vitals.health > 0);
  assert.ok(!g.crew.jobs.some((j) => j.worker === 0));
  assert.equal(switchLeader(g), false);
  assert.equal(danger(g), false);
  run(g, 25);
  assert.equal(alloy(g), 8);
  g.vitals.water = 0;
  g.vitals.health = 0.01;
  run(g, 1);
  assert.equal(g.vitals.health, 0);
  reload(g);
});
test("route around cliffs and veins has clearance throughout; impossible destinations have no route", () => {
  const g = rescued(),
    solids = [...rocks, ...obstacles(g)];
  const path = route(g, g.player, fromView(10, 7), 1.5);
  assert.ok(path?.length);
  let last = g.player;
  for (const p of path) {
    const steps = Math.ceil(distance(last, p) / 0.025);
    for (let i = 1; i <= steps; i++) {
      const point = {
        x: last.x + ((p.x - last.x) * i) / steps,
        z: last.z + ((p.z - last.z) * i) / steps,
      };
      for (const s of solids)
        assert.ok(distance(point, s) >= s.r + 0.31 - 1e-8);
    }
    last = p;
  }
  assert.equal(route(g, g.player, rocks[0], 0.1), null);
});
test("invalid crew, forged cargo and duplicate assignments are rejected", () => {
  const g = delivery();
  for (const edit of [
    (x) => x.crew.mate.bag.water++,
    (x) => (x.crew.mate.player.x = NaN),
    (x) => (x.crew.active = 3),
    (x) => (x.crew.jobs[0].progress = 1),
    (x) => (x.crew.jobs[0].worker = 0),
    (x) => x.crew.jobs.push({ ...x.crew.jobs[0] }),
    (x) => (x.crew.jobs[0].type = "unknown"),
    (x) => (x.vitals.health = 0),
    (x) => (x.crew = null),
  ]) {
    const bad = structuredClone(g);
    edit(bad);
    assert.equal(restore(bad), null);
  }
});

test("version 3 keeps an existing outpost and learned response when the pod needs another site", () => {
  const g = newGame();
  const point = { ...pod(g) };
  g.base.sites.generator = point;
  g.taken.push("a1");
  const drill = new Drill();
  for (let n = 0; n < 200; n++) {
    advance(g, step);
    drill.step(g, true, step);
  }
  g.version = 3;
  delete g.crew;
  const loaded = restore(g);
  assert.ok(loaded);
  assert.ok(loaded.ecology.west.memory > 0);
  assert.deepEqual(loaded.ecology, g.ecology);
  assert.deepEqual(loaded.base, g.base);
  assert.ok(distance(pod(loaded), point) > 2);
  reload(loaded);
});

test("delivery and manual collection cannot duplicate the same supply", () => {
  const g = rescued();
  g.player = { x: 0, z: 0 };
  g.taken.push("a1");
  assert.ok(placeModule(g, "depot", { x: 1.5, z: 1 }));
  assert.ok(enqueue(g, { type: "haul", id: "o1", carrying: false }));
  run(g, 0.25, false);
  assert.ok(collect(g, "o1"));
  run(g, 6, false);
  assert.equal(g.crew.jobs.length, 0);
  assert.equal(g.bag.oxygen, 1);
  assert.equal(g.crew.mate.bag.oxygen, 0);
  assert.equal(stored(g), 0);
  reload(g);
});
