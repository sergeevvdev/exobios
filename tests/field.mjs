import test from "node:test";
import assert from "node:assert/strict";
import { advance, newGame, restore } from "../src/survival.ts";
import { action, threatened } from "../src/field.ts";
import { Drill } from "../src/mining.ts";
import { step } from "../src/world.ts";
function run(g, time, mine = false) {
  const d = new Drill();
  for (let n = 0; n < Math.round(time / step); n++) {
    advance(g, step);
    d.step(g, mine, step);
  }
}
test("field analysis requires growth and unlocks less disruptive extraction", () => {
  const g = newGame();
  action(g, "KeyT");
  action(g, "KeyV");
  assert.equal(g.field.quiet, false);
  run(g, 3, true);
  action(g, "KeyT");
  action(g, "KeyV");
  run(g, 4.5, true);
  assert.equal(g.ecology.west.mined, 4);
  assert.equal(g.ecology.west.stage, 1);
  action(g, "KeyT");
  assert.equal(g.field.armor, false);
  assert.deepEqual(restore(g), g);
});
test("telegraphed strikes can be dodged or reduced by shell research", () => {
  const g = newGame();
  run(g, 7.5, true);
  assert.ok(threatened(g, "west"));
  run(g, 2);
  const copy = restore(g);
  copy.player = { x: 0, z: 0.1 };
  action(copy, "KeyT");
  action(copy, "KeyT");
  run(copy, 1);
  assert.equal(copy.vitals.health, 73);
  const dodge = restore(g);
  dodge.player = { x: 4, z: 0 };
  run(dodge, 1);
  assert.equal(dodge.vitals.health, 76);
  run(g, 1);
  assert.equal(g.vitals.health, 66);
  assert.deepEqual(restore(g), g);
});
test("pulses spend limited charges with independent local resistance", () => {
  const g = newGame();
  run(g, 7.5, true);
  for (const cooldown of [12, 9, 6, 3, 3, 3]) {
    action(g, "KeyQ");
    assert.equal(g.field.west.repelled, cooldown);
    assert.deepEqual(restore(g), g);
    run(g, cooldown + 0.1, true);
  }
  action(g, "KeyQ");
  assert.equal(g.field.ammo, 0);
  assert.equal(g.field.east.resistance, 0);
  assert.ok(threatened(g, "west"));
});
test("v4 migration and invalid equipment rejection", () => {
  const g = newGame(),
    old = { ...g, version: 4 };
  delete old.field;
  assert.deepEqual(restore(old), g);
  for (const bad of [
    { ammo: 7 },
    { quiet: true },
    { armor: true },
    { east: null },
  ])
    assert.equal(restore({ ...g, field: { ...g.field, ...bad } }), null);
});
