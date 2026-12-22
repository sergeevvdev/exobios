import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export function suit(scene: T.Scene) {
  const root = new T.Group(),
    body = new T.Group();
  root.add(body);
  scene.add(root);
  const ivory = 0xefe9d8,
    iron = 0x30374c,
    rubber = 0x181b2b,
    amber = 0xeb783a;
  const materials = new Map<number, T.MeshStandardMaterial>();
  function part(
    parent: T.Group,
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
      ? new T.SphereGeometry(0.5, 16, 12)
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
  part(body, ivory, 0, 1.73, 0.02, 0.56, 0.55, 0.57, true);
  part(body, rubber, 0, 1.74, 0.123, 0.526, 0.427, 0.47, true);
  const glass = part(body, 0x56372c, 0, 1.75, 0.166, 0.49, 0.36, 0.422, true);
  glass.material.roughness = 0.21;
  glass.material.metalness = 0.45;
  part(
    body,
    0xffbb60,
    0,
    1.815,
    0.269,
    0.392,
    0.082,
    0.177,
    true,
  ).material.emissive.setHex(0x99501c);
  part(body, amber, 0, 1.942, -0.05, 0.091, 0.119, 0.296, true);
  part(body, iron, 0, 1.26, -0.275, 0.45, 0.63, 0.24);
  part(body, ivory, 0, 1.31, -0.39, 0.32, 0.41, 0.09);
  part(body, iron, -0.18, 1.71, -0.31, 0.026, 0.64, 0.026);
  for (let i = 0; i < 4; i++)
    part(body, rubber, 0, 1.19 + i * 0.055, -0.44, 0.2, 0.025, 0.02);
  const joints: T.Group[] = [];
  for (const s of [-1, 1]) {
    part(body, iron, s * 0.264, 1.708, 0, 0.081, 0.224, 0.19);
    part(body, amber, s * 0.299, 1.708, 0, 0.029, 0.145, 0.116);
    part(body, iron, s * 0.197, 1.23, 0.157, 0.055, 0.42, 0.07).rotation.z =
      -s * 0.14;
    part(body, amber, s * 0.213, 1.24, -0.32, 0.095, 0.47, 0.12);
    const leg = new T.Group(),
      arm = new T.Group();
    body.add(leg, arm);
    joints.push(leg, arm);
    leg.position.set(s * 0.139, 0.89, 0);
    arm.position.set(s * 0.327, 1.42, 0);
    part(leg, iron, 0, -0.222, 0, 0.223, 0.48, 0.25, true);
    part(leg, rubber, 0, -0.455, 0, 0.193, 0.225, 0.21);
    part(leg, ivory, 0, -0.456, 0.09, 0.171, 0.179, 0.113);
    part(leg, 0x808a97, 0, -0.614, 0, 0.186, 0.265, 0.196);
    part(leg, amber, 0, -0.584, 0, 0.195, 0.059, 0.207);
    part(leg, rubber, 0, -0.785, 0.044, 0.222, 0.21, 0.347);
    part(arm, iron, 0, -0.228, 0, 0.182, 0.477, 0.212, true);
    part(arm, ivory, 0, -0.05, 0, 0.233, 0.22, 0.268, true);
    part(arm, amber, 0, -0.157, 0, 0.19, 0.076, 0.212);
    part(arm, ivory, 0, -0.422, 0.061, 0.17, 0.247, 0.202).rotation.x = -0.44;
    part(arm, rubber, 0, -0.567, 0.146, 0.16, 0.213, 0.197, true);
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
  let phase = 0;
  return {
    root,
    animate(distance: number) {
      phase += distance * 4.2;
      const swing = distance ? Math.sin(phase) * 0.52 : 0;
      body.position.y = Math.abs(swing) * 0.105;
      ghost.position.y = body.position.y;
      joints.forEach(
        (joint, i) => (joint.rotation.x = swing * [1, -0.77, -1, 0.77][i]),
      );
      ghost.children.forEach((child, i) =>
        child.rotation.copy(body.children[i].rotation),
      );
    },
  };
}
