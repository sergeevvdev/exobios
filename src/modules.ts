import * as T from "three";
import { geometry } from "./geometry";
import { distance, kinds, powered, powerRange, specs, type Kind } from "./base";
import type { Game } from "./survival";
import type { Point } from "./world";

const steel = 0x536273,
  black = 0x202c3b,
  orange = 0xe5883f,
  ice = 0xc6ceca;
const panel = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
});
function assembly() {
  const { box, add, finish } = geometry();
  function drum(y: number, r: number, h: number, c: number, top = r, n = 12) {
    add(new T.CylinderGeometry(top, r, h, n), c, 0, y, 0);
  }
  function radial(
    i: number,
    n: number,
    r: number,
    y: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) {
    const a = (i * Math.PI * 2) / n;
    add(
      new T.BoxGeometry(w, h, d),
      c,
      Math.sin(a) * r,
      y,
      Math.cos(a) * r,
      0,
      a,
    );
  }
  function mesh() {
    const m = new T.Mesh(finish(), panel);
    m.receiveShadow = m.castShadow = true;
    return m;
  }
  return { box, drum, radial, mesh };
}
function lamp(
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
) {
  const m = new T.Mesh(
    new T.BoxGeometry(width, height, depth),
    new T.MeshBasicMaterial(),
  );
  m.position.set(x, y, z);
  return m;
}
function shelter() {
  const root = new T.Group();
  const platform = assembly();
  platform.drum(0.076, 1.44, 0.15, black, 1.43);
  platform.drum(0.152, 1.4, 0.04, steel);
  platform.drum(0.176, 0.93, 0.018, black);
  platform.drum(0.19, 0.85, 0.025, 0x849294);
  for (let i = 0; i < 12; i++) {
    platform.radial(
      i,
      12,
      1.18,
      0.18,
      0.49,
      0.032,
      0.29,
      i % 3 ? 0x86939b : orange,
    );
    platform.radial(i, 12, 0.98, 0.2, 0.26, 0.025, 0.05, ice);
  }
  // Each inner wall folds out of the way independently for the camera and entry.
  const interior = new T.Group();
  for (let i = 0; i < 8; i++) {
    const bay = assembly();
    bay.box(0.99, 1.79, 0.105, steel, 0, 1.08, 1.23);
    bay.box(0.95, 0.113, 0.19, ice, 0, 1.975, 1.238);
    bay.box(0.82, 0.51, 0.125, black, 0, 1.37, 1.165);
    bay.box(0.74, 0.37, 0.036, 0x346878, 0, 1.37, 1.097);
    bay.box(0.9, 0.38, 0.28, ice, 0, 0.41, 1.122);
    bay.box(0.84, 0.094, 0.3, black, 0, 0.64, 1.092);
    for (const side of [-1, 1]) {
      bay.box(0.074, 1.74, 0.151, black, 0.438 * side, 1.09, 1.178);
      bay.box(0.058, 0.37, 0.069, orange, 0.434 * side, 0.96, 1.093);
    }
    if (i % 2) {
      for (const side of [-1, 1]) {
        bay.box(
          0.24,
          0.57,
          0.22,
          side < 0 ? 0x559dd4 : 0x5cbeaf,
          side * 0.17,
          0.97,
          1.062,
        );
        bay.box(0.24, 0.095, 0.24, ice, side * 0.17, 0.945, 1.057);
        bay.box(0.12, 0.078, 0.115, black, side * 0.17, 1.287, 1.055);
      }
    } else {
      bay.box(0.69, 0.26, 0.16, black, 0, 0.914, 1.11);
      for (let j = 0; j < 4; j++)
        bay.box(
          0.08,
          0.069,
          0.034,
          j === 0 ? orange : steel,
          j * 0.142 - 0.21,
          0.912,
          1.015,
        );
    }
    const wall = bay.mesh();
    wall.rotation.y = ((i + 0.5) * Math.PI) / 4;
    interior.add(wall);
  }
  interior.visible = false;
  root.add(interior);
  const house = assembly();
  house.drum(1.09, 1.31, 1.85, black, 1.31, 8);
  for (let i = 0; i < 8; i++) {
    house.radial(i + 0.5, 8, 1.235, 0.63, 0.94, 0.87, 0.084, steel);
    house.radial(i + 0.5, 8, 1.243, 1.79, 0.95, 0.46, 0.085, ice);
    house.radial(i + 0.5, 8, 1.235, 1.32, 0.88, 0.38, 0.064, 0x315165);
    house.radial(i + 0.5, 8, 1.28, 1.61, 0.91, 0.047, 0.03, orange);
    house.radial(i, 8, 1.31, 1.12, 0.122, 1.92, 0.14, steel);
    house.radial(i, 8, 1.36, 0.41, 0.178, 0.49, 0.15, black);
    house.radial(i, 8, 1.438, 0.5, 0.122, 0.11, 0.015, orange);
  }
  house.drum(2.07, 1.46, 0.125, black, 1.46, 8);
  house.drum(2.25, 1.46, 0.29, ice, 1.13, 8);
  house.drum(2.415, 1.12, 0.055, steel, 1.03, 8);
  house.drum(2.46, 0.57, 0.047, black, 0.57, 8);
  house.drum(2.49, 0.46, 0.04, orange, 0.46, 8);
  for (let i = 0; i < 8; i++)
    house.radial(i, 8, 0.846, 2.46, 0.065, 0.05, 0.43, 0x8e9ba8);
  for (let i = -2; i <= 2; i++)
    house.box(0.53, 0.04, 0.055, black, 0, 2.52, i * 0.112);
  // Recessed airlock and door rails.
  house.radial(0.5, 8, 1.325, 1.06, 1.07, 1.88, 0.18, black);
  const outer = house.mesh();
  for (const s of [-1, 1]) {
    const angle = Math.PI / 8;
    const g = geometry();
    g.box(0.39, 1.64, 0.055, steel, s * 0.215, 1.02, 1.435);
    g.box(0.2, 0.26, 0.045, 0x172b3d, s * 0.211, 1.47, 1.48);
    g.box(0.054, 1.53, 0.036, orange, s * 0.387, 1, 1.48);
    const door = new T.Mesh(g.finish(), panel);
    door.rotation.y = angle;
    outer.add(door);
  }
  const beacon = lamp(0.71, 0.078, 0.082, 0.566, 1.927, 1.37);
  beacon.rotation.y = Math.PI / 8;
  outer.add(beacon);
  const lighting = new T.PointLight(0xffbe7a, 0, 4);
  lighting.position.set(0.66, 1.94, 1.49);
  const floorLamp = lamp(0.53, 0.02, 0.075, 0, 0.225, 0.69);
  root.add(platform.mesh(), outer, lighting, floorLamp);
  function update(
    active: boolean,
    open: boolean,
    angle: number,
    player: Point,
  ) {
    interior.visible = open;
    if (open)
      for (const wall of interior.children) {
        const a = wall.rotation.y;
        const x = root.position.x + Math.sin(a) * 1.2,
          z = root.position.z + Math.cos(a) * 1.2;
        wall.visible =
          Math.cos(a - angle) < -0.08 && distance(player, { x, z }) > 0.85;
      }
    lighting.position.set(open ? 0 : 0.66, 1.94, open ? 0.58 : 1.49);
    outer.visible = !open;
    beacon.material.color.setHex(active ? 0xffdb94 : 0x732f25);
    floorLamp.material.color.copy(beacon.material.color);
    lighting.intensity = active ? 3 : 0;
  }
  return { root, update };
}

function generator() {
  const root = new T.Group(),
    body = assembly();
  body.drum(0.13, 0.75, 0.22, black, 0.75, 10);
  body.drum(0.32, 0.68, 0.2, orange);
  body.drum(0.83, 0.56, 0.98, black);
  body.drum(1.26, 0.68, 0.12, steel);
  body.drum(1.38, 0.685, 0.135, ice, 0.61);
  body.drum(1.463, 0.5, 0.043, black);
  for (let i = 0; i < 12; i++) {
    body.radial(i, 12, 0.568, 0.83, 0.15, 0.81, 0.128, steel);
    body.radial(i, 12, 0.64, 0.92, 0.112, 0.36, 0.065, i % 3 ? black : orange);
    if (i % 3 === 0) body.radial(i, 12, 0.659, 0.29, 0.26, 0.43, 0.14, steel);
  }
  const fan = assembly();
  for (let i = 0; i < 8; i++)
    fan.radial(i, 8, 0.27, 0, 0.103, 0.038, 0.286, 0x80969f);
  fan.drum(0.015, 0.125, 0.061, orange);
  const rotor = fan.mesh();
  rotor.position.y = 1.504;
  const indicator = lamp(0.228, 0.062, 0.105, 0.35, 1.32, 0.56);
  indicator.rotation.y = 0.56;
  root.add(body.mesh(), rotor, indicator);
  function update(active: boolean, dt: number) {
    indicator.material.color.setHex(active ? 0x7affdd : 0xb23723);
    if (active) rotor.rotation.y += dt * 3.1;
  }
  return { root, update };
}
function depot() {
  const d = assembly();
  d.box(1.28, 0.72, 0.92, steel, 0, 0.44, 0);
  d.box(1.36, 0.154, 0.98, black, 0, 0.16, 0);
  d.box(1.37, 0.155, 1, ice, 0, 0.853, 0);
  for (const s of [-1, 1]) {
    d.box(0.146, 0.86, 1.03, black, s * 0.464, 0.534, 0);
    d.box(0.087, 0.86, 1.051, orange, s * 0.464, 0.55, 0);
    d.box(0.183, 0.178, 0.077, steel, s * 0.464, 0.735, 0.537);
    d.box(0.423, 0.069, 0.049, black, 0, 0.58, s * 0.477);
  }
  d.box(0.663, 0.048, 0.53, steel, 0, 0.946, 0);
  for (let i = -1; i <= 1; i++)
    d.box(0.402, 0.03, 0.063, ice, 0, 0.978, i * 0.12);
  return d.mesh();
}

export type Plan = { kind: Kind; point: Point; valid: boolean };

export function outpost(scene: T.Scene) {
  const home = shelter(),
    unit = generator();
  const models = { shelter: home.root, generator: unit.root, depot: depot() };
  const tint = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const previews = new Map<Kind, T.Object3D>();
  for (const k of kinds) {
    const model = models[k];
    const ghost = model.clone();
    ghost.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material = tint;
        o.castShadow = false;
      }
      if (o instanceof T.Light) o.visible = false;
    });
    previews.set(k, ghost);
    scene.add(model, ghost);
  }
  const perimeter = new T.Mesh(new T.RingGeometry(0.96, 1, 64), tint);
  const radius = new T.Mesh(
    new T.RingGeometry(powerRange - 0.045, powerRange, 96),
    new T.MeshBasicMaterial({
      color: 0x90d6f9,
      transparent: true,
      opacity: 0.7,
    }),
  );
  for (const m of [perimeter, radius]) {
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
  }
  const wire = new T.Mesh(
    new T.BoxGeometry(0.046, 0.036, 1),
    new T.MeshBasicMaterial(),
  );
  scene.add(wire);
  return (g: Game, dt: number, angle: number, plan?: Plan) => {
    const sites = g.base.sites;
    for (const k of kinds) {
      const m = models[k],
        p = sites[k],
        preview = previews.get(k)!;
      m.visible = !!p;
      if (p) m.position.set(p.x, 0, p.z);
      preview.visible = k === plan?.kind;
      if (plan && preview.visible)
        preview.position.set(plan.point.x, 0, plan.point.z);
    }
    const active = powered(g);
    home.update(
      active,
      !!sites.shelter &&
        (distance(g.player, sites.shelter) < 2.13 ||
          (!!g.crew.mate?.vitals.health &&
            distance(g.crew.mate.player, sites.shelter) < 2.13)),
      angle,
      g.player,
    );
    unit.update(g.base.running, dt);
    perimeter.visible = !!plan;
    radius.visible = false;
    if (plan) {
      tint.color.setHex(plan.valid ? 0x6dffe4 : 0xff7655);
      const r = specs[plan.kind].r;
      perimeter.scale.setScalar(r);
      perimeter.position.set(plan.point.x, 0.095, plan.point.z);
      const center = plan.kind === "generator" ? plan.point : sites.generator;
      if (center && plan.kind !== "depot") {
        radius.visible = true;
        radius.position.set(center.x, 0.095, center.z);
      }
    }
    const a = sites.generator,
      b = sites.shelter;
    wire.visible = false;
    if (a && b && distance(a, b) <= powerRange) {
      wire.visible = true;
      wire.position.set((a.x + b.x) / 2, 0.094, (a.z + b.z) / 2);
      wire.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
      wire.scale.z = distance(a, b);
      wire.material.color.setHex(active ? 0xf9bd71 : 0x263244);
    }
  };
}
