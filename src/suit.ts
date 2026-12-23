import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export function suit(scene: T.Scene, medic = false) {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  scene.add(root);
  const ivory = medic ? 0x52acae : 0xefe9d8,
    iron = 0x30374c,
    rubber = 0x181b2b,
    amber = medic ? 0xf9d39b : 0xeb783a;
  const materials = new Map<number, T.MeshStandardMaterial>();
  function part(
    parent: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    oval = false,
  ) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.65 }),
      );
    const geo = oval
      ? new T.SphereGeometry(0.5, 12, 9)
      : new RoundedBoxGeometry(1, 1, 1, 1, 0.19);
    const mesh = new T.Mesh(geo, materials.get(color));
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    mesh.castShadow = true;
    return mesh;
  }
  part(body, iron, 0, 0.91, 0, 0.42, 0.34, 0.34, true);
  part(body, rubber, 0, 1.04, 0, 0.49, 0.108, 0.39);
  part(body, ivory, 0, 1.29, 0, 0.54, 0.48, 0.42, true);
  part(body, iron, 0, 1.28, 0.194, 0.31, 0.23, 0.08);
  part(body, amber, 0, 1.33, 0.24, 0.21, 0.045, 0.02);
  part(body, rubber, 0, 1.49, 0, 0.43, 0.12, 0.43);
  // The head and the shell share a pivot above the pressure collar.
  const head = new T.Group();
  body.add(head);
  head.position.set(0, 1.725, 0.026);
  const skin = 0xeaa071,
    shade = 0xb96248,
    hair = medic ? 0x743b2d : 0x392631;
  part(head, ivory, 0, 0, -0.061, 0.509, 0.516, 0.422, true);
  part(head, rubber, 0, 0, 0.026, 0.467, 0.467, 0.334, true);
  part(head, iron, 0, -0.166, 0.061, 0.41, 0.13, 0.32, true);
  const glass = part(
    head,
    0xace3f3,
    0,
    0.003,
    0.065,
    0.445,
    0.458,
    0.502,
    true,
  );
  Object.assign(glass.material, {
    transparent: true,
    opacity: 0.115,
    roughness: 0.18,
    depthWrite: false,
  });
  glass.castShadow = false;
  // Sculpted brow, cheekbones and jaw remain readable through the clear dome.
  const face = (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => part(head, c, x, y, z, w, h, d, true);
  face(hair, 0, 0.034, 0.123, 0.336, 0.36, 0.25);
  face(skin, 0, 0.016, 0.155, 0.31, 0.335, 0.245);
  face(skin, 0, -0.064, 0.172, 0.252, 0.214, 0.19);
  face(shade, 0, -0.128, 0.193, 0.162, 0.083, 0.11);
  face(0xe69867, 0, -0.118, 0.21, 0.15, 0.082, 0.084);
  face(0xf5b480, 0, -0.01, 0.268, 0.044, 0.091, 0.052);
  face(0xfbb585, 0, -0.031, 0.277, 0.063, 0.035, 0.04);
  face(0x883d39, 0, -0.085, 0.265, 0.089, 0.014, 0.011);
  face(hair, -0.028, 0.154, 0.172, 0.26, 0.092, 0.151).rotation.z = 0.22;
  for (const sign of [-1, 1]) {
    face(hair, sign * 0.066, 0.068, 0.258, 0.097, 0.022, 0.026).rotation.z =
      sign * 0.12;
    face(0xffedcc, sign * 0.064, 0.029, 0.264, 0.065, 0.029, 0.013);
    face(0x342531, sign * 0.061, 0.03, 0.272, 0.032, 0.033, 0.015);
    face(hair, sign * 0.138, 0.068, 0.178, 0.047, 0.155, 0.106);
    face(0xc97457, sign * 0.085, -0.04, 0.245, 0.067, 0.028, 0.021);
    face(iron, sign * 0.225, -0.018, 0.001, 0.076, 0.184, 0.146);
    face(amber, sign * 0.25, -0.018, 0.001, 0.043, 0.115, 0.09);
  }
  face(ivory, 0, -0.185, 0.142, 0.337, 0.067, 0.218);
  part(body, 0xb7b6ac, 0, 1.128, 0, 0.445, 0.27, 0.39, true);
  part(body, amber, 0, 1.004, 0.194, 0.12, 0.08, 0.048);
  part(body, iron, 0, 1.26, -0.275, 0.45, 0.63, 0.24);
  part(body, ivory, 0, 1.31, -0.39, 0.32, 0.41, 0.09);
  part(body, iron, -0.18, 1.71, -0.31, 0.026, 0.64, 0.026);
  for (let i = 0; i < 4; i++)
    part(body, rubber, 0, 1.19 + i * 0.055, -0.44, 0.2, 0.025, 0.02);
  const limbs: {
    s: number;
    hip: T.Group;
    knee: T.Group;
    shoulder: T.Group;
    elbow: T.Group;
  }[] = [];
  const joints = [head];
  for (const s of [-1, 1]) {
    part(body, iron, s * 0.181, 1.29, 0.156, 0.051, 0.37, 0.075).rotation.z =
      -s * 0.18;
    part(body, amber, s * 0.213, 1.24, -0.32, 0.095, 0.47, 0.12);
    const hip = new T.Group(),
      knee = new T.Group(),
      shoulder = new T.Group(),
      elbow = new T.Group();
    hip.position.set(s * 0.124, 0.914, 0);
    shoulder.position.set(s * 0.285, 1.4, 0);
    knee.position.y = -0.421;
    elbow.position.y = -0.327;
    hip.add(knee);
    shoulder.add(elbow);
    body.add(hip, shoulder);
    joints.push(hip, knee, shoulder, elbow);
    limbs.push({ s, hip, knee, shoulder, elbow });
    // Padded textile folds over the joints, reinforced knees and soft gloves.
    const cloth = medic ? 0x497489 : 0xc6c4ba;
    part(hip, cloth, 0, -0.208, 0, 0.244, 0.559, 0.275, true);
    part(hip, iron, s * 0.08, -0.209, 0, 0.099, 0.18, 0.186);
    part(hip, amber, s * 0.116, -0.18, 0, 0.041, 0.046, 0.169);
    part(knee, iron, 0, 0, 0, 0.2, 0.2, 0.208, true);
    part(knee, 0x778698, 0, 0, 0.079, 0.177, 0.177, 0.109, true);
    part(knee, ivory, 0, -0.188, 0, 0.208, 0.401, 0.224, true);
    part(knee, iron, 0, -0.338, 0, 0.203, 0.193, 0.226, true);
    part(knee, rubber, 0, -0.439, 0.049, 0.204, 0.106, 0.342);
    part(knee, iron, 0, -0.389, 0.062, 0.214, 0.14, 0.338, true);
    part(shoulder, ivory, 0, -0.12, 0, 0.21, 0.46, 0.232, true);
    part(shoulder, amber, 0, -0.117, 0, 0.212, 0.064, 0.234, true);
    part(elbow, cloth, 0, 0, 0, 0.172, 0.21, 0.183, true);
    part(elbow, ivory, 0, -0.136, 0, 0.186, 0.31, 0.194, true);
    part(elbow, iron, 0, -0.246, 0, 0.161, 0.077, 0.166, true);
    part(elbow, 0x45495b, 0, -0.327, 0, 0.131, 0.194, 0.158, true);
    part(elbow, rubber, -s * 0.056, -0.318, 0.05, 0.058, 0.116, 0.085, true);
    for (const i of [0, 1, 2]) {
      part(
        hip,
        cloth,
        0,
        -0.31 - i * 0.036,
        0,
        0.215 - i * 0.009,
        0.091,
        0.246 - i * 0.01,
        true,
      ).rotation.z = 0.16 * s;
      part(
        shoulder,
        cloth,
        0,
        -0.226 - i * 0.035,
        0,
        0.19 - i * 0.008,
        0.09,
        0.207 - i * 0.009,
        true,
      ).rotation.z = -0.19 * s;
    }
  }
  if (medic) {
    root.scale.setScalar(0.96);
    face(hair, 0.068, 0.136, 0.203, 0.19, 0.099, 0.098).rotation.z = -0.49;
    part(body, ivory, 0, 1.22, -0.45, 0.29, 0.26, 0.04);
    part(body, amber, 0, 1.22, -0.48, 0.21, 0.057, 0.015);
    part(body, amber, 0, 1.22, -0.48, 0.057, 0.21, 0.015);
  }
  // One vertex-coloured draw per rigid segment, retaining the reflective visor.
  const fabric = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
  });
  for (const group of [body, ...joints]) {
    const pieces: T.BufferGeometry[] = [];
    for (const piece of [...group.children]) {
      if (
        !(piece instanceof T.Mesh) ||
        piece === glass ||
        piece.material.emissive.getHex()
      )
        continue;
      piece.updateMatrix();
      const g: T.BufferGeometry = piece.geometry.index
        ? piece.geometry.toNonIndexed()
        : piece.geometry;
      g.applyMatrix4(piece.matrix);
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3)
        piece.material.color.toArray(colors, i);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      pieces.push(g);
      group.remove(piece);
    }
    const shell = new T.Mesh(mergeGeometries(pieces), fabric);
    shell.castShadow = true;
    group.add(shell);
  }
  const disc = document.createElement("canvas");
  disc.width = disc.height = 64;
  const ctx = disc.getContext("2d")!;
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, "#18112dda");
  fade.addColorStop(1, "#18112d00");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.25, 1.05),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(disc),
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.018;
  root.add(contact);
  // Show a muted silhouette only where terrain occludes the explorer.
  const ghost = body.clone();
  body.traverse((o) => (o.renderOrder = 2));
  const mask = new T.MeshBasicMaterial({
    color: 0x91e4db,
    depthFunc: T.GreaterDepth,
    depthWrite: false,
  });
  ghost.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.renderOrder = 1;
      o.material = mask;
      o.castShadow = false;
    }
  });
  root.add(ghost);
  const originals: T.Object3D[] = [],
    copies: T.Object3D[] = [];
  body.traverse((o) => {
    if (o instanceof T.Group) originals.push(o);
  });
  ghost.traverse((o) => {
    if (o instanceof T.Group) copies.push(o);
  });
  const hand = new T.Object3D();
  hand.position.set(0, -0.335, 0.01);
  limbs[0].elbow.add(hand);
  const crate = part(body, 0xe29d55, 0, 0.98, -0.438, 0.48, 0.32, 0.32);
  part(crate, iron, 0, 0, -0.5, 0.18, 1.03, 0.04);
  let phase = 0,
    stride = 0,
    breath = 0;
  return {
    root,
    hand,
    animate(distance: number, dt: number, mining: boolean, carrying = false) {
      crate.visible = carrying;
      phase += distance * 3.86;
      breath += dt * 2.35;
      stride +=
        ((distance > 0.0001 ? 1 : 0) - stride) * (1 - Math.exp(-17 * dt));
      body.position.y = stride * (0.034 * Math.cos(phase * 2) - 0.018);
      body.rotation.y = 0.097 * Math.sin(phase) * stride;
      head.rotation.x = -0.325 + 0.025 * Math.sin(breath) + stride * 0.17;
      head.rotation.y = -body.rotation.y + 0.075 * Math.sin(breath * 0.53);
      for (const { s, hip, knee, shoulder, elbow } of limbs) {
        const swing = s * Math.sin(phase) * stride;
        const lift = Math.max(0, s * Math.cos(phase)) * stride;
        hip.rotation.x = -swing * 0.52 - 0.39 * lift - 0.055;
        knee.rotation.x = 0.11 + 0.87 * lift;
        shoulder.rotation.x = 0.19 + 0.42 * swing;
        shoulder.rotation.z = s * (0.072 + 0.019 * Math.cos(breath));
        elbow.rotation.x = -0.44 - 0.19 * stride + 0.21 * swing;
      }
      if (mining) {
        head.rotation.x = 0.21;
        limbs[0].shoulder.rotation.x = -0.58;
        limbs[0].elbow.rotation.x = -0.64 + 0.035 * Math.sin(breath * 15);
      }
      ghost.position.copy(body.position);
      copies.forEach((g, i) => g.rotation.copy(originals[i].rotation));
    },
  };
}
