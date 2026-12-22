import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { pickups, type Game, type Item, type Pickup } from "./survival";

function model(item: Item) {
  const parts: T.BufferGeometry[] = [];
  const dark = 0x252f41,
    ivory = 0xe6e1d3,
    blue = 0x528cc6;
  function add(
    g: T.BufferGeometry,
    tint: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.applyMatrix4(
      new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)),
    );
    geo.translate(x, y, z);
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    const color = new T.Color(tint);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    geo.setAttribute("color", new T.BufferAttribute(rgb, 3));
    parts.push(geo);
  }
  function box(
    w: number,
    h: number,
    d: number,
    tint: number,
    x: number,
    y: number,
    z: number,
  ) {
    add(new RoundedBoxGeometry(w, h, d, 1, 0.028), tint, x, y, z);
  }
  if (item === "oxygen") {
    // Banded oxygen flask with a recessed valve and a protective handle.
    function band(radius: number, h: number, tint: number, y: number) {
      add(new T.CylinderGeometry(radius, radius, h, 12), tint, 0, y, 0);
    }
    band(0.195, 0.1, dark, 0.06);
    band(0.178, 0.55, blue, 0.36);
    band(0.184, 0.19, ivory, 0.37);
    band(0.189, 0.038, dark, 0.2);
    band(0.19, 0.04, dark, 0.57);
    add(new T.SphereGeometry(0.176, 12, 8), ivory, 0, 0.59, 0);
    band(0.095, 0.12, dark, 0.78);
    band(0.078, 0.04, 0xff8844, 0.85);
    for (const x of [-0.14, 0.14]) box(0.045, 0.26, 0.07, dark, x, 0.755, 0);
    box(0.323, 0.04, 0.07, dark, 0, 0.88, 0);
    for (const z of [-0.18, 0.18]) box(0.104, 0.092, 0.02, blue, 0, 0.37, z);
  } else if (item === "health") {
    box(0.75, 0.33, 0.51, dark, 0, 0.18, 0);
    box(0.76, 0.19, 0.52, ivory, 0, 0.29, 0);
    box(0.5, 0.02, 0.46, 0xb3463e, 0, 0.389, 0);
    box(0.29, 0.012, 0.09, ivory, 0, 0.405, 0);
    box(0.09, 0.013, 0.29, ivory, 0, 0.406, 0);
    for (const x of [-0.29, 0.29])
      box(0.082, 0.126, 0.055, dark, x, 0.24, 0.254);
    box(0.27, 0.066, 0.094, dark, 0, 0.186, 0.29);
  } else {
    // A low rosette surrounds three translucent-looking water bladders.
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4;
      add(
        new T.OctahedronGeometry(1).scale(0.094, 0.32, 0.068),
        i % 2 ? 0x2d646b : 0x589390,
        Math.sin(a) * 0.225,
        0.17,
        Math.cos(a) * 0.225,
        0.98,
        a,
        0,
      );
    }
    for (const [x, y, z, r] of [
      [-0.16, 0.36, -0.07, 0.17],
      [0.13, 0.53, 0, 0.224],
      [-0.04, 0.26, 0.2, 0.137],
    ]) {
      add(new T.CylinderGeometry(0.035, 0.05, y, 6), 0x255566, x, y / 2, z);
      add(new T.IcosahedronGeometry(r, 1).scale(1, 1.3, 1), 0x39cbbc, x, y, z);
      add(new T.IcosahedronGeometry(r * 0.35), 0xbefce5, x, y + r * 1.18, z);
    }
  }
  return mergeGeometries(parts);
}

export function fieldSupplies(scene: T.Scene) {
  const shapes = {
    oxygen: model("oxygen"),
    health: model("health"),
    water: model("water"),
  };
  const surface = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    flatShading: true,
  });
  const pads = new T.CircleGeometry(0.37, 16);
  const shadow = new T.MeshBasicMaterial({
    color: 0x16162d,
    opacity: 0.38,
    transparent: true,
    depthWrite: false,
  });
  const ring = new T.Group();
  const paint = new T.MeshBasicMaterial({ color: 0xffdc98, depthWrite: false });
  const arc = new T.RingGeometry(0.52, 0.56, 16, 1, 0.2, Math.PI / 2 - 0.4);
  for (let i = 0; i < 4; i++) {
    const segment = new T.Mesh(arc, paint);
    segment.rotation.z = (i * Math.PI) / 2;
    ring.add(segment);
  }
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  const models = pickups.map((p) => {
    const mesh = new T.Mesh(shapes[p.item], surface);
    mesh.rotation.y = p.x * 0.47;
    mesh.position.set(p.x, 0.075, p.z);
    mesh.castShadow = true;
    const pad = new T.Mesh(pads, shadow);
    pad.rotation.x = -Math.PI / 2;
    mesh.add(pad);
    scene.add(mesh);
    return mesh;
  });
  const ray = new T.Raycaster();
  function hit(x: number, y: number, camera: T.Camera) {
    ray.setFromCamera(new T.Vector2(x, y), camera);
    const match = ray
      .intersectObjects(models, false)
      .find((hit) => hit.object.visible);
    return match
      ? pickups[models.findIndex((model) => model === match.object)]
      : undefined;
  }
  function draw(game: Game, target?: Pickup) {
    pickups.forEach((p, i) => {
      models[i].visible = !game.taken.includes(p.id);
    });
    ring.visible = !!target;
    if (target) ring.position.set(target.x, 0.09, target.z);
  }
  return { hit, draw };
}
