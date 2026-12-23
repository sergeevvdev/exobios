import * as T from "three";
import { covered } from "./base";
import { veins, zones, reserve } from "./ecology";
import { geometry } from "./geometry";
import type { Zone } from "./ecology";
import type { Game } from "./survival";
import { random } from "./world";

const V = T.Vector3;
const tau = Math.PI * 2;
function mineral() {
  const stone = geometry();
  const rnd = random(401);
  stone.add(
    new T.DodecahedronGeometry(0.64).scale(1, 0.51, 1),
    0x433846,
    0,
    0.1,
    0,
  );
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4,
      r = 0.14 * Math.sqrt(i);
    const h = 0.68 - r + rnd() * 0.16;
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    // Bands of warm metal interrupt the blue fracture faces.
    for (const [offset, height, color] of [
      [0, 0.78, 0x596573],
      [0.78, 0.11, 0xf3a154],
      [0.89, 0.11, 0x925941],
    ]) {
      const part = new T.CylinderGeometry(0.16, 0.18, h * height, 5);
      const y = h * (offset + height / 2);
      stone.add(
        part,
        color,
        x * (1 + 0.44 * y),
        y,
        z * (1 + 0.44 * y),
        0.44 * z,
        0,
        -0.44 * x,
      );
    }
    stone.add(
      new T.ConeGeometry(0.158, 0.129, 5),
      0xffcf80,
      x * (1 + 0.44 * h),
      h + 0.05,
      z * (1 + 0.44 * h),
      z,
      0,
      -x,
    );
  }
  return stone.finish();
}

function growth() {
  const fibers = geometry(),
    shell = geometry();
  const rnd = random(991);
  function polar(a: number, r: number, y: number) {
    return new V(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  // Each vein splits into finer strands and ends in a small spore sac.
  for (let i = 0; i < 14; i++) {
    const a = (tau * (i + rnd() * 0.45)) / 14;
    const r = 1 + rnd() * 0.63;
    const points = [
      polar(a, 0.25, 0.31),
      polar(a + 0.14, 0.51, 0.17),
      polar(a, 0.76, 0.088),
      polar(a - 0.16, r * 0.86, 0.096),
      polar(a, r, 0.075),
    ];
    fibers.add(
      new T.TubeGeometry(new T.CatmullRomCurve3(points), 12, 0.033, 5),
      i % 2 ? 0xc95970 : 0x9b495e,
      0,
      0,
      0,
    );
    const end = polar(a + 0.21, r * 0.91, 0.15 + rnd() * 0.16);
    fibers.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3([
          points[2],
          polar(a + 0.24, r * 0.78, 0.09),
          end,
        ]),
        7,
        0.019,
        4,
      ),
      0xe57d78,
      0,
      0,
      0,
    );
    fibers.add(
      new T.IcosahedronGeometry(0.067).scale(1, 1.52, 1),
      0xffac7b,
      end.x,
      end.y,
      end.z,
    );
  }
  // Overlapping faceted plates fold over the mineral as resistance increases.
  for (let i = 0; i < 11; i++) {
    const a = (i * tau) / 11;
    const h = 0.73 + rnd() * 0.38;
    const p = polar(a, 0.52, h * 0.5);
    const plate = new T.IcosahedronGeometry(1, 0)
      .scale(0.25, h * 0.66, 0.17)
      .rotateX(-0.32)
      .rotateY(a);
    shell.add(plate, i % 2 ? 0x88405d : 0x6a3753, p.x, p.y, p.z);
    const spine = [
      polar(a, 0.62, 0.18),
      polar(a, 0.69, h * 0.49),
      polar(a, 0.57, h * 0.88),
      polar(a, 0.33, h * 1.08),
    ];
    shell.add(
      new T.TubeGeometry(new T.CatmullRomCurve3(spine), 8, 0.045, 5),
      0xdd6864,
      0,
      0,
      0,
    );
    const tip = spine[3];
    shell.add(
      new T.ConeGeometry(0.084, 0.32, 5).rotateX(-0.72).rotateY(a),
      0xffb184,
      tip.x,
      tip.y + 0.03,
      tip.z,
    );
  }
  return { fibers: fibers.finish(), shell: shell.finish() };
}

function stain() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const fade = ctx.createRadialGradient(64, 64, 5, 64, 64, 64);
  fade.addColorStop(0, "#1c102a");
  fade.addColorStop(0.58, "#37162bc9");
  fade.addColorStop(1, "#37162b00");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function veinView(scene: T.Scene) {
  const rock = mineral(),
    organic = growth(),
    map = stain();
  const surface = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.79,
  });
  const patches = zones.map((id) => {
    const root = new T.Group();
    root.position.set(veins[id].x, 0, veins[id].z);
    scene.add(root);
    const stone = new T.Mesh(rock, surface);
    const roots = new T.Mesh(organic.fibers, surface);
    const plates = new T.Mesh(organic.shell, surface);
    roots.scale.setScalar(0);
    plates.scale.y = 0;
    const spot = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    spot.rotation.x = -Math.PI / 2;
    spot.position.y = 0.065;
    stone.castShadow = plates.castShadow = true;
    root.add(spot, stone, roots, plates);
    return { id, root, spot, stone, roots, plates };
  });

  const cutter = new T.Group();
  const tool = geometry();
  tool.box(0.15, 0.16, 0.34, 0x283543, 0, 0, 0.08);
  tool.box(0.16, 0.17, 0.09, 0xef924b, 0, 0, 0.15);
  tool.add(
    new T.CylinderGeometry(0.041, 0.062, 0.16, 8),
    0xbfc4c7,
    0,
    0,
    0.31,
    Math.PI / 2,
  );
  const ray = new T.Mesh(
    new T.CylinderGeometry(0.01, 0.017, 1, 6).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffcb78 }),
  );
  const sparks = new T.Mesh(
    new T.IcosahedronGeometry(0.066),
    new T.MeshBasicMaterial({ color: 0xffe6a1 }),
  );
  cutter.add(new T.Mesh(tool.finish(), surface), ray, sparks);
  const cutters = [cutter, cutter.clone()];
  scene.add(...cutters);
  const target = new V();
  let clock = 0;
  return (
    game: Game,
    workers: { zone: Zone | undefined; hand: T.Object3D }[],
    dt: number,
  ) => {
    clock += dt;
    for (const { id, root, stone, spot, roots, plates } of patches) {
      root.visible = !covered(game, id);
      const cell = game.ecology[id];
      const pulse = Math.sin(clock * 3.1);
      stone.scale.y = cell.mined === reserve ? 0.14 : 1;
      const speed = 1 - Math.exp(-dt * 5);
      const reach =
        roots.scale.x + ((cell.stage ? 0.98 : 0) - roots.scale.x) * speed;
      // Only the simulation selects the stage. Interpolation softens transitions.
      roots.scale.set(reach, reach * (1 + 0.09 * pulse), reach);
      roots.visible = reach > 0.015;
      const armor =
        plates.scale.y +
        ((cell.stage === 2 ? 1 + 0.034 * pulse : 0) - plates.scale.y) * speed;
      plates.scale.set(0.84 + 0.16 * armor, armor, 0.84 + 0.16 * armor);
      plates.visible = armor > 0.015;
      spot.scale.setScalar(1.7 + reach * 2.3);
      spot.material.opacity = 0.52 + 0.42 * reach;
    }
    workers.forEach(({ zone: id, hand }, i) => {
      const cutter = cutters[i],
        ray = cutter.children[1],
        sparks = cutter.children[2];
      cutter.visible = !!id;
      if (id) {
        hand.getWorldPosition(cutter.position);
        target.set(
          veins[id].x,
          0.72 + 0.17 * game.ecology[id].stage,
          veins[id].z,
        );
        cutter.lookAt(target);
        const length = target.distanceTo(cutter.position);
        ray.scale.z = Math.max(0, length - 0.35);
        ray.position.z = (length + 0.35) / 2;
        sparks.position.z = length;
        sparks.scale.setScalar(1 + 0.36 * Math.sin(clock * 43));
      }
    });
  };
}
