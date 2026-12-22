import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  collect,
  items,
  nearest,
  newGame,
  pickups,
  reach,
  restore,
  stackLimit,
  supplies,
  use,
} from "../src/survival.ts";
import { obstacles } from "../src/base.ts";
import { veins } from "../src/ecology.ts";
import { drillReach } from "../src/mining.ts";
import { rocks, step } from "../src/world.ts";

test("one target in reach, pickup survives reload and cannot be duplicated", () => {
  const g = newGame();
  assert.equal(nearest(g).id, "o1");
  assert.equal(collect(g, "w1"), false);
  assert.ok(collect(g, "o1"));
  assert.equal(collect(g, "o1"), false);
  const loaded = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(loaded, g);
  assert.equal(nearest(loaded), undefined);
  assert.equal(collect(loaded, "o1"), false);
  assert.ok(use(loaded, "oxygen"));
  assert.equal(loaded.vitals.oxygen, 100);
  assert.equal(use(loaded, "oxygen"), false);
  assert.equal(restore(loaded).bag.oxygen, 0);
  assert.equal(collect(loaded, "o1"), false);
});

test("all marked supplies can be picked up and have distinct stable IDs", () => {
  const g = newGame();
  assert.equal(new Set(pickups.map((p) => p.id)).size, pickups.length);
  for (const p of pickups) {
    g.player = { x: p.x, z: p.z };
    assert.ok(collect(g, p.id));
    if (p.item === "alloy") {
      assert.deepEqual(restore(g), g);
      continue;
    }
    g.vitals[p.item] = 50;
    assert.ok(use(g, p.item));
    assert.equal(g.vitals[p.item], 50 + supplies[p.item].amount);
    assert.deepEqual(restore(g), g);
  }
});

test("full compartments or full vitals never waste a supply", () => {
  const g = newGame();
  for (const p of pickups
    .filter((p) => p.item === "water")
    .slice(0, stackLimit + 1)) {
    g.player = { x: p.x, z: p.z };
    if (g.bag.water === stackLimit) {
      assert.equal(collect(g, p.id), false);
      assert.equal(nearest(g).id, p.id);
      g.vitals.water = 100;
      assert.equal(use(g, "water"), false);
      assert.equal(g.bag.water, stackLimit);
      g.vitals.water = 10;
      assert.ok(use(g, "water"));
    }
    assert.ok(collect(g, p.id));
  }
  assert.equal(g.bag.water, stackLimit);
});

test("fixed steps deplete oxygen and water, treatment stops damage, death is final", () => {
  const g = newGame();
  collect(g, "o1");
  const before = { ...g.vitals };
  for (let i = 0; i < 60; i++) advance(g, step);
  assert.ok(g.vitals.oxygen < before.oxygen && g.vitals.water < before.water);
  assert.equal(g.vitals.health, before.health);
  g.vitals.oxygen = 0;
  advance(g, step);
  const hurt = g.vitals.health;
  assert.ok(hurt < before.health);
  use(g, "oxygen");
  advance(g, step);
  assert.equal(g.vitals.health, hurt);
  g.vitals.water = 0;
  for (let i = 0; i < 6000; i++) advance(g, step);
  assert.equal(g.vitals.health, 0);
  assert.equal(nearest(g), undefined);
  assert.deepEqual(restore(g), g);
});

test("reject malformed, unsupported and inconsistent save data", () => {
  const g = newGame();
  for (const raw of [
    null,
    {},
    { ...g, version: 4 },
    { ...g, player: { x: 26, z: 0 } },
    { ...g, player: { x: NaN, z: 0 } },
    { ...g, taken: ["x"] },
    { ...g, taken: ["o1", "o1"] },
    { ...g, taken: {} },
  ])
    assert.equal(restore(raw), null);
  for (const key of items) {
    for (const n of [null, -1, Infinity, 101, "4"])
      assert.equal(restore({ ...g, vitals: { ...g.vitals, [key]: n } }), null);
    for (const n of [1, 0.5, -1, "0"])
      assert.equal(restore({ ...g, bag: { ...g.bag, [key]: n } }), null);
  }
});

test("all supplies and veins are reachable around rocks and mineral deposits", () => {
  // 25 cm grid with extra clearance for the segments between samples.
  const stack = [[0, 0]];
  const seen = new Set();
  const solids = [...rocks, ...obstacles(newGame())];
  const remaining = new Set([
    ...pickups.map((p) => ({ ...p, range: reach })),
    ...Object.values(veins).map((p) => ({ ...p, range: drillReach })),
  ]);
  while (stack.length && remaining.size) {
    const [u, v] = stack.pop();
    const key = u + "," + v;
    const x = u / 4,
      z = v / 4;
    if (Math.abs(x) > 25 || Math.abs(z) > 25 || seen.has(key)) continue;
    seen.add(key);
    if (
      solids.some(
        (r) => (r.x - x) ** 2 + (r.z - z) ** 2 < (r.r + 0.31 + 0.125) ** 2,
      )
    )
      continue;
    for (const p of remaining) {
      if (Math.hypot(p.x - x, p.z - z) < p.range) remaining.delete(p);
    }
    stack.push([u - 1, v], [u + 1, v], [u, v - 1], [u, v + 1]);
  }
  assert.deepEqual([...remaining], []);
});
