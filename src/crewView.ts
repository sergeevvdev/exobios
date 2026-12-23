import { routine } from "./autonomy";
import * as T from "three";
import { geometry } from "./geometry";
import { suit } from "./suit";
import { distance, specs } from "./base";
import { member, pod, maxJobs, type Id } from "./crew";
import { target } from "./jobs";
import { veins } from "./ecology";
import type { Drill } from "./mining";
import type { Game } from "./survival";
import type { Point } from "./world";

function capsule(scene: T.Scene) {
  const shell = geometry();
  const frame = 0x33394d,
    ceramic = 0xe6dcc8,
    orange = 0xe4783d;
  for (const [y, top, bottom, h, color] of [
    [0.2, 0.78, 0.85, 0.3, frame],
    [0.42, 0.74, 0.78, 0.17, orange],
    [0.99, 0.67, 0.73, 1.03, ceramic],
    [1.56, 0.63, 0.7, 0.15, frame],
    [1.73, 0.46, 0.64, 0.22, orange],
    [1.91, 0.37, 0.45, 0.16, ceramic],
  ])
    shell.add(new T.CylinderGeometry(top, bottom, h, 10), color, 0, y, 0);
  shell.box(0.88, 1.27, 0.23, frame, 0, 0.94, 0.58);
  shell.box(0.72, 1.09, 0.21, 0x617785, 0, 0.96, 0.665);
  shell.box(0.6, 0.5, 0.18, 0x153646, 0, 1.14, 0.706);
  shell.box(0.46, 0.065, 0.04, 0x7ec5c8, 0, 1.26, 0.79);
  shell.box(0.29, 0.075, 0.05, ceramic, 0, 0.68, 0.783);
  shell.box(0.075, 0.29, 0.05, ceramic, 0, 0.68, 0.783);
  for (const s of [-1, 1]) {
    shell.box(0.16, 1.21, 0.36, frame, s * 0.64, 0.91, 0.16);
    shell.box(0.18, 0.7, 0.37, orange, s * 0.64, 1, 0.16);
    shell.box(0.29, 0.14, 0.53, frame, s * 0.82, 0.14, 0.26);
    shell.add(
      new T.BoxGeometry(0.14, 0.55, 0.18),
      0x8795a1,
      s * 0.73,
      0.36,
      0.25,
      0,
      0,
      s * 0.48,
    );
  }
  const hull = new T.Mesh(
    shell.finish(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      flatShading: true,
    }),
  );
  hull.castShadow = true;
  hull.rotation.set(-0.04, 0.45, 0.14);
  const lamp = new T.Mesh(
    new T.CylinderGeometry(0.13, 0.15, 0.18, 10),
    new T.MeshBasicMaterial({ color: 0x8cfff3 }),
  );
  lamp.position.y = 2.06;
  hull.add(lamp);
  const pulse = new T.Mesh(
    new T.RingGeometry(0.96, 1, 44),
    new T.MeshBasicMaterial({
      color: 0x75eddb,
      transparent: true,
      depthWrite: false,
    }),
  );
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.095;
  const glow = new T.Color(0x84ffea);
  const root = new T.Group();
  root.add(hull, pulse);
  scene.add(root);
  return (g: Game, time: number) => {
    const p = pod(g);
    root.visible = !!p;
    if (p) {
      root.position.set(p.x, 0, p.z);
      const phase = (time * 0.68) % 1;
      pulse.scale.setScalar(1 + phase * 0.78);
      pulse.material.opacity = 1 - phase;
      lamp.material.color
        .setScalar(0.5 + Math.cos(time * 6) * 0.3)
        .multiply(glow);
    }
  };
}

export function crewView(scene: T.Scene) {
  const beacon = capsule(scene);
  const crew = [suit(scene), suit(scene, true)];
  const last: (Point | undefined)[] = [];
  const facing = [0.64, 1.06];
  const markers = Array.from({ length: maxJobs }, () => {
    const ring = new T.Mesh(
      new T.RingGeometry(1, 1.045, 40),
      new T.MeshBasicMaterial({ color: 0x87e6cc }),
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    return ring;
  });
  let clock = 0;
  return (g: Game, drill: Drill, dt: number) => {
    clock += dt;
    beacon(g, clock);
    const plans = g.crew.jobs.filter((j) => j.type === "build");
    markers.forEach((ring, i) => {
      const j = plans[i];
      ring.visible = !!j;
      if (j) {
        ring.scale.setScalar(specs[j.kind].r);
        ring.position.set(j.point.x, 0.094, j.point.z);
      }
    });
    return crew.map((model, index) => {
      const id = index as Id,
        person = member(g, id);
      const { root, hand } = model;
      root.visible = !!person?.vitals.health;
      if (!person || !root.visible) {
        last[id] = undefined;
        return { hand, zone: undefined };
      }
      const p = person.player,
        old = last[id] ?? p;
      const walk = distance(p, old);
      last[id] = { ...p };
      const job = g.crew.jobs.find((j) => j.worker === id);
      const zone =
        id === g.crew.active && drill.zone
          ? drill.zone
          : job?.type === "mine" && job.progress && !walk
            ? job.zone
            : undefined;
      const to = zone ? veins[zone] : job && !walk ? target(g, job) : undefined;
      if (to) facing[id] = Math.atan2(to.x - p.x, to.z - p.z);
      else if (walk) facing[id] = Math.atan2(p.x - old.x, p.z - old.z);
      const diff = facing[id] - root.rotation.y;
      root.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-17 * dt));
      const shelter = g.base.sites.shelter;
      const lift = shelter
        ? T.MathUtils.clamp((1.57 - distance(p, shelter)) * 0.8, 0, 0.2)
        : 0;
      root.position.set(p.x, lift, p.z);
      model.animate(
        walk,
        dt,
        !!zone || !!(job?.type === "build" && job.progress && !walk),
        (job?.type === "haul" && job.carrying) || !!routine(p).cargo,
      );
      return { hand, zone };
    });
  };
}
