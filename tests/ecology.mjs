import test from "node:test";
import assert from "node:assert/strict";
import { advance, collect, newGame, restore } from "../src/survival.ts";
import {
  freshEcology,
  settle,
  extract,
  reserve,
  veins,
} from "../src/ecology.ts";
import { Drill, inReach } from "../src/mining.ts";
import { alloy, placeModule, covered, obstacles } from "../src/base.ts";
import { step } from "../src/world.ts";

function run(game, drill, seconds, held = true) {
  for (let i = 0; i < Math.round(seconds / step); i++) {
    advance(game, step);
    drill.step(game, held, step);
  }
}

test("only completed mechanical extractions affect the local site and credit alloy", () => {
  const g = newGame(),
    d = new Drill();
  assert.equal(inReach(g), "west");
  assert.ok(collect(g, "o1"));
  run(g, d, 1);
  run(g, d, 1, false);
  assert.equal(d.progress, 0);
  assert.deepEqual(g.ecology, freshEcology());
  assert.equal(alloy(g), 0);
  run(g, d, 1.5);
  assert.equal(alloy(g), 1);
  assert.equal(g.ecology.west.stage, 0);
  run(g, d, 1.5);
  assert.equal(g.ecology.west.stage, 1);
  run(g, d, 4.5);
  assert.equal(g.ecology.west.stage, 2);
  assert.equal(alloy(g), 4);
  assert.deepEqual(g.ecology.east, freshEcology().east);
  run(g, d, 4);
  assert.equal(alloy(g), 4);
  run(g, d, 1);
  assert.equal(alloy(g), 5);
});

test("old exposure fades before memory, the same dose then elicits a faster response", () => {
  const g = newGame(),
    d = new Drill();
  run(g, d, 7.5);
  const memory = g.ecology.west.memory;
  run(g, d, 22, false);
  assert.equal(g.ecology.west.stage, 1);
  run(g, d, 23, false);
  const restored = restore(JSON.parse(JSON.stringify(g)));
  const { west, east } = restored.ecology;
  assert.equal(west.stage, 0);
  assert.equal(west.exposure, 0);
  assert.ok(west.memory > 0 && west.memory < memory);
  extract(west);
  extract(east);
  assert.equal(west.exposure, east.exposure);
  assert.equal(west.stage, 1);
  assert.equal(east.stage, 0);
  settle(restored.ecology, 1100);
  assert.equal(west.memory, 0);
  assert.equal(west.stage, 0);
});

test("independent zones and game instances, changing targets cancels partial drilling", () => {
  const g = newGame(),
    second = newGame(),
    d = new Drill();
  run(g, d, 1.25);
  g.player = { x: veins.east.x + 1, z: veins.east.z };
  run(g, d, 0.25);
  assert.equal(alloy(g), 0);
  run(g, d, 2.75);
  assert.equal(g.ecology.east.stage, 1);
  assert.deepEqual(g.ecology.west, second.ecology.west);
  assert.deepEqual(second.ecology, freshEcology());
  g.player = { x: 22, z: 20 };
  run(g, d, 10);
  assert.equal(alloy(g), 2);
  assert.equal(d.progress, 0);
  g.vitals.health = 0;
  g.player = { x: 0, z: 0 };
  run(g, d, 2);
  assert.equal(alloy(g), 2);
});

test("fixed steps are independent of frame grouping; resistance and yield are bounded", () => {
  const a = newGame(),
    b = newGame(),
    first = new Drill(),
    second = new Drill();
  run(a, first, 120);
  for (let i = 0; i < 1200; i++) run(b, second, 0.1);
  assert.deepEqual(a.ecology, b.ecology);
  assert.equal(alloy(a), reserve);
  assert.equal(first.zone, undefined);
  assert.equal(extract(a.ecology.west), false);
  assert.ok(a.ecology.west.memory <= 1);
  assert.deepEqual(restore(a), a);
});

test("mined metal pays for construction, persists and cannot be counted twice", () => {
  const g = newGame();
  assert.ok(collect(g, "o1"));
  run(g, new Drill(), 7.5);
  assert.equal(placeModule(g, "generator", veins.west), false);
  assert.ok(placeModule(g, "shelter", { x: 1.5, z: -1.5 }));
  assert.equal(alloy(g), 0);
  const loaded = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(loaded, g);
  assert.equal(alloy(loaded), 0);
  assert.equal(restore({ ...g, ecology: freshEcology() }), null);
});

test("version 2 bases covering deposits survive the upgrade without disturbing the vein", () => {
  const old = { ...newGame(), version: 2, taken: ["a1"] };
  delete old.ecology;
  old.base.sites.generator = { x: veins.west.x, z: veins.west.z };
  const g = restore(old);
  assert.equal(g.version, 6);
  assert.deepEqual(g.ecology, freshEcology());
  assert.equal(covered(g, "west"), true);
  assert.equal(inReach(g), undefined);
  assert.deepEqual(restore(g), g);
  assert.equal(obstacles(g).length, 3);
  assert.ok(placeModule(g, "generator", { x: -1.5, z: -1 }));
  assert.equal(inReach(g), "west");
});

test("reject invalid stages, impossible memory, forged quantities and missing zones", () => {
  const g = newGame();
  for (const field of [
    { exposure: NaN },
    { exposure: 1 },
    { mined: 1.2 },
    { mined: reserve + 1 },
    { memory: 2 },
    { memory: 0.4 },
    { stage: 2 },
    { stage: -1 },
  ]) {
    const bad = structuredClone(g);
    Object.assign(bad.ecology.west, field);
    assert.equal(restore(bad), null);
  }
  for (const ecology of [undefined, {}, null, { west: g.ecology.west }])
    assert.equal(restore({ ...g, ecology }), null);
});
