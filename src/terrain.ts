import * as T from "three";
import { distance, kinds, specs } from "./base";
import type { Game } from "./survival";
import { random, rocks, fromView } from "./world";
const rand = random(992),
  tau = Math.PI * 2;
const V = T.Vector3,
  C = T.Color;
const stone = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
// Mineral mottling in world coordinates, shared across facets.
const grainRandom = random(5);
const grain = new Uint8Array(256 * 256);
for (let i = 0; i < grain.length; i++) grain[i] = grainRandom() * 256;
const noise = new T.DataTexture(grain, 256, 256, T.RedFormat);
noise.wrapS = noise.wrapT = T.RepeatWrapping;
noise.magFilter = noise.minFilter = T.LinearFilter;
noise.needsUpdate = true;
function mineral(material: T.MeshLambertMaterial) {
  material.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: noise };
    s.vertexShader =
      "varying vec3 rock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n rock=(modelMatrix*vec4(position,1.)).xyz;",
      );
    s.fragmentShader =
      "varying vec3 rock; uniform sampler2D grain;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec2 uvRock=rock.xz+rock.y*vec2(.38,.62);
 float fleck=texture2D(grain,uvRock*.35).r+texture2D(grain,uvRock*.059).r+texture2D(grain,uvRock*.013).r;
 diffuseColor.rgb*=.79+.14*fleck;
 `,
      );
  };
}
mineral(stone);
const ink = new T.LineBasicMaterial({
  color: 0x162036,
  transparent: true,
  opacity: 0.58,
});
// Batch hand-shaped facets by neighbourhood for frustum culling.
class Batch {
  pos: number[] = [];
  rgb: number[] = [];
  edges: number[] = [];
  tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, u: T.Color, v = u, w = u) {
    this.pos.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    this.rgb.push(...u.toArray(), ...v.toArray(), ...w.toArray());
  }
  line(a: T.Vector3, b: T.Vector3) {
    this.edges.push(...a.toArray(), ...b.toArray());
  }
  finish(scene: T.Object3D, material = stone) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    if (this.edges.length) {
      const e = new T.BufferGeometry();
      e.setAttribute("position", new T.Float32BufferAttribute(this.edges, 3));
      scene.add(new T.LineSegments(e, ink));
    }
    return g;
  }
}
function column(batch: Batch, x: number, z: number, r: number, h: number) {
  const n = 5 + Math.floor(rand() * 3),
    start = rand() * tau;
  const tone = new C(h < 0.2 ? 0x686778 : 0x526783)
    .lerp(new C(0x736571), rand() * 0.45)
    .multiplyScalar(0.7 + rand() * 0.5);
  const tilt = rand() * 0.28 - 0.14;
  const base = [],
    lip = [],
    cap = [];
  for (let i = 0; i < n; i++) {
    const a = start + (tau * (i + rand() * 0.32)) / n,
      d = r * (0.78 + rand() * 0.31);
    const dx = Math.cos(a) * d,
      dz = Math.sin(a) * d;
    const y = h * (0.93 + tilt * Math.cos(a) + rand() * 0.06);
    base.push(new V(x + dx, -0.035, z + dz));
    lip.push(
      new V(
        x + dx * 0.92 + r * tilt,
        y * (0.84 + rand() * 0.14),
        z + dz * 0.93,
      ),
    );
    cap.push(new V(x + dx * 0.81 + r * tilt, y, z + dz * 0.82));
  }
  const top = tone.clone().lerp(new C(0x7894af), h > 0.2 ? 0.42 : 0.06);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      a = base[i],
      b = base[j],
      c = lip[i],
      d = lip[j],
      e = cap[i],
      f = cap[j];
    const mid = tone.clone().multiplyScalar(0.64 + rand() * 0.46);
    const low = mid.clone().multiplyScalar(0.24);
    batch.tri(a, c, b, low, mid, low);
    batch.tri(b, c, d, low, mid, mid);
    batch.tri(c, e, d, mid, top, mid);
    batch.tri(d, e, f, mid, top, top);
    batch.tri(e, new V(x, h * 0.98, z), f, top);
    if (r > 0.18) {
      batch.line(e, f);
      if (i % 2 === 0) batch.line(a, c);
    }
  }
}
function garden(b: Batch, x: number, z: number, size: number) {
  // Coral brush with branching blades
  for (let i = 0; i < 85; i++) {
    const a = rand() * tau,
      d = rand() * 0.84,
      H = (0.12 + rand() * 0.38) * (1 - d * 0.65);
    const p = new V(x + Math.sin(a) * d * size, 0, z + Math.cos(a) * d * size);
    const bend = new V(
      (rand() - 0.5) * 0.24,
      H,
      (rand() - 0.5) * 0.24,
    ).multiplyScalar(size);
    const m = p.clone().addScaledVector(bend, 0.63);
    const dark = new C(0x4a284d),
      tip = new C(rand() < 0.6 ? 0xff8274 : 0xcb5370);
    const side = new V(
      0.035 * Math.cos(i),
      0,
      0.035 * Math.sin(i),
    ).multiplyScalar(size);
    const l = m.clone().sub(side),
      r = m.clone().add(side);
    b.tri(p, l, r, dark, tip, dark);
    b.tri(l, r, p.clone().add(bend), tip, dark, tip);
    b.tri(
      m,
      l,
      l
        .clone()
        .addScaledVector(side, -2)
        .setY(H * size * 0.85),
      dark,
      tip,
      tip,
    );
  }
  // Curving seed stalks and flared spore cups
  for (let k = 0; k < 4; k++) {
    const angle = k * 2.4 + x,
      H = size * (0.78 + rand() * 0.65);
    let previous: T.Vector3[] = [];
    let last = new C(0x28213e);
    for (const [t, w, tint] of [
      [0, 0.057, 0x382037],
      [0.45, 0.036, 0x66324c],
      [0.83, 0.022, 0xd46668],
      [0.86, 0.125, 0x95354e],
      [0.96, 0.104, 0xff7965],
      [1, 0.048, 0xffcf80],
      [1.01, 0, 0xffdb87],
    ]) {
      const d = size * (0.12 + t * t * 0.36);
      const ring = Array.from(
        { length: 6 },
        (_, i) =>
          new V(
            x + d * Math.cos(angle) + w * size * Math.cos((i * tau) / 6),
            H * t,
            z + d * Math.sin(angle) + w * size * Math.sin((i * tau) / 6),
          ),
      );
      const c = new C(tint);
      if (previous.length)
        for (let i = 0; i < 6; i++) {
          const j = (i + 1) % 6;
          b.tri(previous[i], ring[i], previous[j], last, c, last);
          b.tri(previous[j], ring[i], ring[j], last, c, c);
        }
      previous = ring;
      last = c;
    }
  }
  // Folded, ribbed fans rising from a violet heart
  for (let j = 0; j < 3; j++) {
    const root = new V(
      x + (0.45 - j * 0.46) * size,
      0,
      z + rand() * 0.48 * size,
    );
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + j,
        D = size * (0.18 + rand() * 0.34),
        H = size * (0.34 + rand() * 0.67);
      const dir = new V(Math.cos(a), 0, Math.sin(a)),
        side = new V(-dir.z, 0, dir.x);
      const mid = root
        .clone()
        .addScaledVector(dir, D * 0.68)
        .setY(H * 0.7);
      const end = root.clone().addScaledVector(dir, D).setY(H);
      const left = mid.clone().addScaledVector(side, -size * 0.09),
        right = mid.clone().addScaledVector(side, size * 0.09);
      mid.y += size * 0.08;
      const base = new C(0x382747),
        edge = new C(j === 1 ? 0x4db8b2 : 0x865779);
      const vein = new C(j === 1 ? 0xb7f3ce : 0xef9588);
      for (const p of [left, right]) {
        b.tri(root, p, mid, base, edge, vein);
        b.tri(mid, p, end, vein, edge, vein);
      }
    }
  }
}
export function terrain(scene: T.Object3D) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 3072;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#77738a";
  ctx.fillRect(0, 0, 3072, 3072);
  ctx.translate(1536, 1536);
  ctx.scale(48, 48);
  for (let i = 0; i < 54000; i++) {
    const x = rand() * 64 - 32,
      z = rand() * 64 - 32,
      r = 0.018 + rand() ** 5 * (i < 3000 ? 2.3 : 0.24);
    ctx.fillStyle = ["#a699a51c", "#393a6017", "#5665801f", "#b6adba1a"][i % 4];
    ctx.beginPath();
    for (let j = 0; j < 14; j++) {
      const a = (j * tau) / 14,
        d = r * (0.48 + rand() * 0.56);
      ctx.lineTo(x + d * Math.cos(a), z + d * 0.61 * Math.sin(a));
    }
    ctx.fill();
  }
  function shade(x: number, z: number, r: number) {
    const g = ctx.createRadialGradient(x, z, 0, x, z, r);
    g.addColorStop(0, "#1c1738df");
    g.addColorStop(1, "#231b3900");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, z - r, r * 2, r * 2);
  }
  const flora = stone.clone();
  const time = { value: 0 };
  flora.onBeforeCompile = (s) => {
    s.uniforms.clock = time;
    s.vertexShader =
      "uniform float clock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n transformed.x+=.045*position.y*position.y*sin(clock*1.6+position.z*2.+position.x);",
      );
  };
  const chunks = new Map<string, Batch>();
  function chunk(x: number, z: number, plant = false) {
    const key = [Math.floor(x / 7), Math.floor(z / 7), plant].join();
    if (!chunks.has(key)) chunks.set(key, new Batch());
    return chunks.get(key)!;
  }
  // Keep each plant colony together when clearing a module footprint.
  type Colony = { x: number; z: number; first: number; end: number };
  const colonies = new Map<Batch, Colony[]>();
  function grow(x: number, z: number, s: number) {
    const batch = chunk(x, z, true);
    const first = batch.pos.length / 3;
    garden(batch, x, z, s);
    if (!colonies.has(batch)) colonies.set(batch, []);
    colonies.get(batch)!.push({ x, z, first, end: batch.pos.length / 3 });
    shade(x, z, 1.3 * s);
  }
  for (const [i, { x, z, r, h }] of rocks.entries()) {
    column(chunk(x, z), x, z, r, h);
    shade(x, z, r * 2.6);
    if (i % 19 >= 11) {
      const center = rocks[i - (i % 19)],
        dx = x - center.x,
        dz = z - center.z;
      if (i % 2) grow(x + dx * 0.32, z + dz * 0.32, 0.64 + rand() * 0.61);
      for (let k = 0; k < 8; k++) {
        const u = x + dx * 0.33 + rand() * 1.8 - 0.9,
          v = z + dz * 0.33 + rand() * 1.8 - 0.9,
          d = 0.04 + rand() ** 3 * 0.36;
        column(chunk(u, v), u, v, d, d * (0.46 + rand() * 0.72));
        shade(u, v, d * 1.75);
      }
    }
  }
  for (const [u, v, s] of [
    [-2.25, 0.25, 1.13],
    [2.12, -1.25, 0.88],
    [3, 2.4, 0.7],
    [-2.8, -0.4, 0.68],
  ]) {
    const p = fromView(u, v);
    grow(p.x, p.z, s);
  }
  for (let i = 0; i < 2700; i++) {
    const x = rand() * 60 - 30,
      z = rand() * 60 - 30,
      r = i < 330 ? 0.38 + rand() * 1.22 : 0.035 + rand() ** 3 * 0.16;
    if (Math.hypot(x, z) < r + 0.6) continue;
    column(chunk(x, z), x, z, r, 0.012 + r * 0.028);
    shade(x, z, r * 1.42);
  }
  const foliage: {
    geometry: T.BufferGeometry;
    index: T.Uint32BufferAttribute;
    ranges: Colony[];
  }[] = [];
  for (const [key, b] of chunks) {
    const geometry = b.finish(scene, key.endsWith("true") ? flora : stone);
    const ranges = colonies.get(b);
    if (!ranges) continue;
    const index = new T.Uint32BufferAttribute(
      new Uint32Array(geometry.attributes.position.count),
      1,
    );
    geometry.setIndex(index);
    foliage.push({ geometry, index, ranges });
  }

  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  map.repeat.set(3, 3);
  map.offset.set(-1, -1); // Keep the central tile aligned to the baked contact shadows.
  const floor = new T.Mesh(
    new T.PlaneGeometry(192, 192),
    new T.MeshLambertMaterial({ map }),
  );
  mineral(floor.material);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  let previous: Game["base"]["sites"] | undefined;
  function clearSites(sites: Game["base"]["sites"]) {
    if (previous && kinds.every((k) => previous?.[k] === sites[k])) return;
    previous = { ...sites };
    for (const { geometry, index, ranges } of foliage) {
      let visible = 0;
      for (const range of ranges) {
        if (
          kinds.some((k) => {
            const p = sites[k];
            return p && distance(p, range) < specs[k].r + 0.32;
          })
        )
          continue;
        for (let i = range.first; i < range.end; i++)
          index.array[visible++] = i;
      }
      index.needsUpdate = true;
      geometry.setDrawRange(0, visible);
    }
  }
  return { time, clearSites };
}
