import test from "node:test";
import assert from "node:assert/strict";
import { move, rocks, step } from "../src/world.ts";
test("camera axes and speed", () => {
  const p = { x: 0, z: 0 };
  move(p, 0, -1, Math.PI / 2, false);
  assert.ok(Math.abs(p.x + 3.6 * step) < 1e-8);
  const q = { x: 0, z: 0 };
  move(q, 1, 1, 0, false);
  assert.ok(Math.abs(Math.hypot(q.x, q.z) + p.x) < 1e-8);
});
test("rock blocks movement, camera crosses and stops at boundary", () => {
  for (const free of [false, true]) {
    const p = { x: 0, z: 0 };
    for (let i = 0; i < 600; i++) {
      move(p, -1, -0.33, Math.PI / 4, free);
      if (!free)
        for (const b of rocks)
          assert.ok(Math.hypot(p.x - b.x, p.z - b.z) >= b.r + 0.3);
    }
    assert.equal(p.x === -25, free);
  }
});
