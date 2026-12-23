import * as T from "three";
import { geometry } from "./geometry";
import { covered } from "./base";
import { zones, veins } from "./ecology";
import { range, threatened } from "./field";
import type { Game } from "./survival";

export function fauna(scene: T.Scene) {
  const shell = geometry();
  for (let i = 0; i < 5; i++) {
    const w = 0.31 - 0.034 * i;
    shell.add(
      new T.IcosahedronGeometry(1, 1).scale(w, w * 0.85, 0.23),
      i % 2 ? 0x395567 : 0x273b54,
      0,
      0,
      0.24 - i * 0.19,
    );
    shell.add(
      new T.ConeGeometry(0.075, 0.29, 5),
      0xf3a463,
      0,
      w,
      0.24 - i * 0.19,
      -0.45,
    );
  }
  const fin = geometry();
  for (let i = 0; i < 4; i++)
    fin.add(
      new T.IcosahedronGeometry(1).scale(0.48 - i * 0.045, 0.065, 0.13),
      i % 2 ? 0x56b6b1 : 0x99decc,
      0.43 - i * 0.04,
      0,
      0.19 - i * 0.16,
      0,
      0.22 + i * 0.14,
    );
  for (const sign of [-1, 1]) {
    shell.add(
      new T.SphereGeometry(0.067, 7, 5),
      0xffb660,
      sign * 0.15,
      0.06,
      0.43,
    );
    shell.add(
      new T.ConeGeometry(0.065, 0.4, 5),
      0xef996e,
      sign * 0.19,
      -0.12,
      0.47,
      2.1,
      0,
      sign * 0.3,
    );
  }
  const body = shell.finish(),
    wing = fin.finish();
  const models = zones.map((id, i) => {
    const mat = new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
    });
    const root = new T.Mesh(body, mat);
    root.castShadow = true;
    const wings = [-1, 1].map((s) => {
      const mesh = new T.Mesh(wing, mat);
      mesh.scale.x = s;
      mesh.position.x = s * 0.17;
      root.add(mesh);
      return mesh;
    });
    const ring = new T.Mesh(
      new T.RingGeometry(range - 0.045, range, 64),
      new T.MeshBasicMaterial({
        color: 0xff8064,
        transparent: true,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    const p = veins[id];
    ring.position.set(p.x, 0.105, p.z);
    scene.add(root, ring);
    return (g: Game, time: number) => {
      const s = g.field[id],
        alert = threatened(g, id);
      const a = time * 0.94 + i * 3;
      root.visible = !covered(g, id);
      const radius = s.repelled ? 2.45 : alert ? 0.83 : 1.13;
      const dive = alert ? Math.pow(s.charge / 3, 6) : 0;
      root.position.set(
        p.x + radius * Math.sin(a),
        1.75 + 0.14 * Math.sin(3 * a) - dive * 0.68,
        p.z + radius * Math.cos(a),
      );
      root.rotation.y = alert ? a : a + Math.PI / 2;
      root.rotation.x = dive * 0.6;
      root.scale.setScalar(s.repelled ? 0.42 : alert ? 1 : 0.63);
      mat.emissive.setHex(alert ? 0x8a2519 : 0x000000);
      for (const w of wings)
        w.rotation.z = w.scale.x * Math.sin(time * (alert ? 26 : 15)) * 0.65;
      ring.visible = alert;
      ring.material.opacity = 0.4 + s.charge * 0.19;
    };
  });
  let t = 0;
  return (g: Game, dt: number) => {
    t += dt;
    for (const draw of models) draw(g, t);
  };
}
