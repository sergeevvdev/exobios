import * as T from "three";
import { reefs, rig, random } from "./world";
import { geometry } from "./geometry";
import type { Game } from "./survival";

export function reef(scene: T.Scene, home: T.Group) {
  const root = new T.Group();
  scene.add(root);
  const rnd = random(762);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#538685";
  ctx.fillRect(0, 0, 1024, 1024);
  function pool(x: number, z: number, r: number, color: string) {
    const u = 512 + x * 16,
      v = 512 + z * 16;
    const fade = ctx.createRadialGradient(u, v, 0, u, v, r * 16);
    fade.addColorStop(0, color);
    fade.addColorStop(1, "transparent");
    ctx.fillStyle = fade;
    ctx.fillRect(u - r * 16, v - r * 16, r * 32, r * 32);
  }
  for (let i = 0; i < 800; i++)
    pool(
      rnd() * 60 - 30,
      rnd() * 60 - 30,
      rnd() * 4 + 0.4,
      i % 2 ? "#13224866" : "#84d8ad55",
    );
  for (const b of [...reefs, { ...rig, r: 0.83 }])
    pool(b.x, b.z, b.r * 2.35, "#101831fa");
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(
    new T.PlaneGeometry(64, 64),
    new T.MeshStandardMaterial({ map, roughness: 0.78 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);
  const shapes = geometry();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
  });
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * 58 - 29,
      z = rnd() * 58 - 29,
      r = 0.05 + rnd() ** 4 * 0.62;
    shapes.add(
      new T.CylinderGeometry(r * 0.87, r, 0.025 + rnd() * 0.05, 6),
      [0x376f70, 0x275659, 0x417574, 0x376466][i % 4],
      x,
      0,
      z,
    );
  }
  for (const { x, z, r } of reefs) {
    shapes.add(
      new T.DodecahedronGeometry(r).scale(1, 0.51, 1),
      0x29354b,
      x,
      0.15,
      z,
    );
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        d = r * Math.sqrt(i / 16),
        h = r * (0.8 + 2 * rnd()) * (1 - i / 21);
      const u = x + d * Math.sin(a),
        v = z + d * Math.cos(a);
      const width = r * (0.15 + 0.14 * rnd());
      shapes.add(
        new T.CylinderGeometry(width * 0.72, width, h, 5),
        i % 3 ? 0x499993 : 0x8274a7,
        u,
        h * 0.5,
        v,
      );
      shapes.add(
        new T.ConeGeometry(width * 0.72, width * 1.9, 5),
        i % 3 ? 0x9fe5ca : 0xffae85,
        u,
        h + width * 0.95,
        v,
      );
    }
  }
  for (let i = 0; i < 680; i++) {
    const x = rnd() * 52 - 26,
      z = rnd() * 52 - 26;
    const size = 0.45 + rnd() ** 3 * 2.1;
    if (Math.hypot(x, z) < 2) continue;
    pool(x, z, size * 0.74, "#13253bcc");
    if (size > 1.55) {
      const height = size * 0.51;
      shapes.add(
        new T.CylinderGeometry(0.045, 0.1, height, 6),
        0x55415f,
        x,
        height * 0.5,
        z,
      );
      shapes.add(
        new T.SphereGeometry(0.24 * size, 9, 5, 0, Math.PI * 2, 0, 1.66).scale(
          1,
          0.65,
          1,
        ),
        0xbc5862,
        x,
        height,
        z,
      );
      shapes.add(
        new T.CylinderGeometry(size * 0.24, size * 0.23, 0.054, 9),
        0xffbd78,
        x,
        height,
        z,
      );
    }
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047;
      shapes.add(
        new T.IcosahedronGeometry(1).scale(
          0.084 * size,
          (0.23 + rnd() * 0.22) * size,
          0.05 * size,
        ),
        k % 2 ? 0xd38883 : 0xffbe7d,
        x + 0.17 * size * Math.sin(a),
        0.22 * size,
        z + 0.17 * size * Math.cos(a),
        0.54,
        a,
        0,
      );
    }
  }
  const mesh = new T.Mesh(shapes.finish(), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  const unit = geometry();
  for (const [y, r, h, c] of [
    [0.2, 0.89, 0.34, 0x2a3749],
    [0.49, 0.72, 0.28, 0xdd7339],
    [0.9, 0.53, 0.62, 0xcedcd7],
    [1.3, 0.65, 0.17, 0x344964],
    [1.46, 0.63, 0.11, 0xf5b058],
  ])
    unit.add(new T.CylinderGeometry(r, r, h, 8), c, rig.x, y, rig.z);
  for (const s of [-1, 1])
    unit.box(0.19, 1.8, 0.26, 0x374360, rig.x + s * 0.55, 1, rig.z);
  unit.box(1.38, 0.19, 0.41, 0xe29b56, rig.x, 1.91, rig.z);
  const pump = new T.Mesh(unit.finish(), mat);
  pump.castShadow = true;
  root.add(pump);
  const auger = new T.Mesh(
    new T.CylinderGeometry(0.18, 0.28, 0.8, 6),
    new T.MeshStandardMaterial({ color: 0x93f1ca }),
  );
  root.add(auger);
  const cargo = new T.Mesh(
    new T.BoxGeometry(0.52, 0.38, 0.52),
    new T.MeshStandardMaterial({ color: 0xffa64f }),
  );
  scene.add(cargo);
  const rotors = new T.Mesh(
    new T.BoxGeometry(1.32, 0.08, 0.23),
    new T.MeshStandardMaterial({ color: 0x273446 }),
  );
  rotors.position.y = 0.26;
  cargo.add(rotors);
  const fog = scene.fog,
    sky = scene.background,
    sea = new T.Color(0x7bb5ac),
    mist = new T.Fog(0x74aaa9, 31, 53);
  return (g: Game) => {
    const { remote, station: s } = g.world;
    root.visible = remote;
    home.visible = !remote;
    scene.background = remote ? sea : sky;
    scene.fog = remote ? mist : fog;
    auger.position.set(
      rig.x,
      1.89 + Math.sin(s.progress * Math.PI * 8) * 0.21,
      rig.z,
    );
    auger.rotation.y = s.progress * 25;
    cargo.visible = s.flight > 0;
    const d = (remote ? 4 - s.flight : s.flight) * 2.5;
    cargo.position.set(
      (remote ? rig.x : 0) - d,
      2.4 + d * 0.48,
      (remote ? rig.z : 0) - d,
    );
    rotors.rotation.y = s.flight * 32;
  };
}
