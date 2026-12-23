import test from "node:test";
import assert from "node:assert/strict";
import {
  newGame,
  advance,
  restore,
  collect,
  pickups,
} from "../src/survival.ts";
import { move, rocks } from "../src/world.ts";
import {
  alloy,
  placementError,
  placeModule,
  inside,
  powered,
  obstacles,
  transfer,
  toggleGenerator,
} from "../src/base.ts";

const shelter = { x: 2.75, z: -0.25 },
  generator = { x: -1.5, z: -1 },
  depot = { x: 0.25, z: 1.5 };
function equipped() {
  const g = newGame();
  for (const id of ["o1", "a1", "a2", "a3"]) {
    const p = pickups.find((p) => p.id === id);
    g.player = { x: p.x, z: p.z };
    assert.ok(collect(g, id));
    assert.equal(collect(g, id), false);
  }
  g.player = { x: 0, z: 0 };
  return g;
}
function built() {
  const g = equipped();
  assert.equal(alloy(g), 9);
  assert.ok(placeModule(g, "shelter", shelter));
  assert.ok(placeModule(g, "generator", generator));
  assert.ok(toggleGenerator(g));
  assert.ok(placeModule(g, "depot", depot));
  assert.equal(alloy(g), 0);
  return g;
}

test("build only on clear ground in reach and spend alloy once", () => {
  const g = equipped();
  assert.equal(placeModule(newGame(), "shelter", shelter), false);
  for (const point of [
    g.player,
    rocks[0],
    { x: 22, z: 0 },
    { x: NaN, z: 0 },
    pickups.find((p) => p.id === "h1"),
  ]) {
    assert.ok(placementError(g, "generator", point));
    assert.equal(placeModule(g, "generator", point), false);
  }
  assert.equal(alloy(g), 9);
  assert.ok(placeModule(g, "shelter", shelter));
  assert.equal(alloy(g), 5);
  assert.equal(placeModule(g, "generator", shelter), false);
  assert.equal(
    placementError(g, "shelter", { x: 3, z: -0.25 }),
    "Сначала соберите предметы",
  );
  assert.ok(placeModule(g, "shelter", { x: 3, z: 0 }));
  assert.equal(alloy(g), 5);
  g.player = { x: 15, z: 10 };
  assert.equal(placeModule(g, "shelter", { x: 14, z: 12 }), false);
});

test("generator only supplies a nearby occupied shelter when running", () => {
  const g = equipped();
  placeModule(g, "shelter", shelter);
  placeModule(g, "generator", generator);
  assert.equal(powered(g), false);
  assert.ok(toggleGenerator(g));
  assert.ok(powered(g));
  advance(g, 1);
  assert.ok(g.vitals.oxygen < 68);
  g.player = { ...shelter };
  assert.equal(toggleGenerator(g), false);
  assert.ok(inside(g));
  advance(g, 1);
  assert.ok(g.vitals.oxygen > 68 && g.vitals.water > 61);
  g.player = { x: 0, z: 0 };
  assert.ok(toggleGenerator(g));
  assert.equal(powered(g), false);
  g.player = { ...shelter };
  const before = g.vitals.oxygen;
  advance(g, 1);
  assert.ok(g.vitals.oxygen < before);
  g.base.running = true;
  g.base.sites.generator = { x: -12, z: -5 };
  assert.equal(powered(g), false);
});

test("stock transfer is local, conserved and persisted, no double withdrawal", () => {
  const g = built();
  assert.equal(transfer(g, "water", "deposit"), false);
  assert.ok(transfer(g, "oxygen", "deposit"));
  assert.equal(transfer(g, "oxygen", "deposit"), false);
  const loaded = restore(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(loaded, g);
  assert.ok(powered(loaded));
  assert.equal(transfer(loaded, "oxygen", "withdraw"), true);
  assert.equal(transfer(loaded, "oxygen", "withdraw"), false);
  assert.equal(loaded.bag.oxygen, 1);
  loaded.player = { x: 20, z: 0 };
  assert.equal(transfer(loaded, "oxygen", "deposit"), false);
});
test("storage has finite capacity and does not overflow a full bag", () => {
  const g = built();
  g.base.stock = { oxygen: 5, water: 4, health: 3 };
  assert.equal(transfer(g, "oxygen", "deposit"), false);
  g.bag.oxygen = 4;
  assert.equal(transfer(g, "oxygen", "withdraw"), false);
  assert.equal(g.base.stock.oxygen, 5);
});
test("migrate v1 inventory without minting materials, reject impossible sites or stock", () => {
  const legacy = { ...newGame(), version: 1, taken: ["o1"] };
  delete legacy.base;
  delete legacy.ecology;
  legacy.bag.oxygen = 1;
  const g = restore(legacy);
  assert.equal(g.version, 6);
  assert.equal(g.bag.oxygen, 1);
  assert.equal(alloy(g), 0);
  assert.equal(restore({ ...legacy, taken: ["o1", "a1"] }), null);
  const b = built();
  for (const bad of [
    { ...b, taken: ["o1"] },
    { ...b, base: { ...b.base, stock: { ...b.base.stock, oxygen: 1 } } },
    { ...b, base: { ...b.base, sites: { ...b.base.sites, depot: generator } } },
    { ...b, player: generator },
    { ...b, base: null },
  ])
    assert.equal(restore(bad), null);
});
test("solid modules stop player movement", () => {
  const g = built();
  const p = { ...g.player };
  const solids = obstacles(g);
  for (let i = 0; i < 70; i++) {
    move(p, 0.25, 1.5, 0, false, solids);
    assert.ok(Math.hypot(p.x - depot.x, p.z - depot.z) > 1.1);
  }
});
