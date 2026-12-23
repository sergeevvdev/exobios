import { reef } from "./reef";
import { fauna } from "./fauna";
import { veinView } from "./veinView";
import { veins, zones, reactions } from "./ecology";
import { outpost } from "./modules";
import { obstacles } from "./base";
import "./style.css";
import { mineOrder } from "./jobs";
import { survivalHud } from "./hud";
import { fieldSupplies } from "./props";
import * as T from "three";
import { move, step } from "./world";
import { terrain } from "./terrain";
import { crewView } from "./crewView";
const canvas = document.querySelector("canvas")!,
  out = document.querySelector("output")!,
  quality = document.querySelector<HTMLButtonElement>("#quality")!;
function error() {
  out.hidden = false;
  out.textContent =
    "WebGL 2 недоступен. Проверьте аппаратное ускорение и обновите страницу.";
}
canvas.addEventListener("webglcontextlost", error);
const context = canvas.getContext("webgl2", { antialias: true });
if (!context) {
  error();
  throw Error("WebGL 2");
}
const renderer = new T.WebGLRenderer({ canvas, context });
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
scene.background = new T.Color(0x68768b);
scene.fog = new T.Fog(0x8397b6, 33, 52);
scene.add(new T.HemisphereLight(0xdce9ff, 0xa18cae, 1.63));
const sun = new T.DirectionalLight(0xffeed9, 2.14);
sun.position.set(-12, 21, 7);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -36,
  right: 36,
  top: 36,
  bottom: -36,
  near: 0.1,
  far: 68,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.035;
sun.shadow.bias = -0.0002;
scene.add(sun);
const home = new T.Group();
scene.add(home);
const drawRegion = reef(scene, home);
const landscape = terrain(home),
  drawCrew = crewView(scene);
const props = fieldSupplies(scene);
const drawBase = outpost(scene);
const drawFauna = fauna(scene);
const drawVeins = veinView(scene);
const ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
const ray = new T.Raycaster();
let cursor: T.Vector2 | undefined;
function groundPoint() {
  if (!cursor) return;
  ray.setFromCamera(cursor, camera);
  const p = ray.ray.intersectPlane(ground, new T.Vector3());
  if (p) return { x: Math.round(p.x * 4) / 4, z: Math.round(p.z * 4) / 4 };
}
function track(e: MouseEvent) {
  cursor = new T.Vector2(
    (2 * e.offsetX) / canvas.clientWidth - 1,
    1 - (2 * e.offsetY) / canvas.clientHeight,
  );
}
canvas.onpointermove = track;
canvas.onpointerleave = () => {
  cursor = undefined;
};
const focus = { x: 0, z: 0 };
let angle = Math.PI / 4,
  height = 11,
  target = 11,
  free = false,
  high = true;
const keys = new Set<string>();
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 1.5 : 0.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = high;
  quality.innerHTML = (high ? "Высокое" : "Экономное") + " <kbd>G</kbd>";
}
function toggle() {
  high = !high;
  resize();
  canvas.focus();
}
quality.onclick = toggle;
window.onresize = resize;
resize();
const hud = survivalHud(canvas, (colony) => {
  free = colony;
  keys.clear();
  Object.assign(focus, hud.game.player);
});
canvas.focus();
canvas.onpointerdown = () => canvas.focus();
canvas.onclick = (e) => {
  if ((free && !hud.inColony()) || hud.paused()) return;
  if (hud.camp.selected) {
    track(e);
    const p = groundPoint();
    if (p) hud.camp.place(p);
    return;
  }
  const target = props.hit(
    (2 * e.offsetX) / canvas.clientWidth - 1,
    1 - (2 * e.offsetY) / canvas.clientHeight,
    camera,
  );
  if (hud.inColony()) {
    if (target && target.item !== "alloy")
      return hud.order({ type: "haul", id: target.id, carrying: false });
    track(e);
    const p = groundPoint();
    if (p)
      for (const id of zones)
        if (Math.hypot(p.x - veins[id].x, p.z - veins[id].z) < 1.25)
          hud.order(mineOrder(id));
  } else if (target) hud.take(target.id);
};
canvas.onkeydown = (e) => {
  if (hud.paused() || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.code === "Tab" || e.code === "Escape") e.preventDefault();
  if (e.repeat) return;
  if (e.code !== "KeyR" || (!free && !hud.camp.selected)) keys.add(e.code);
  if (e.code === "Tab" || e.code === "KeyB") keys.delete("KeyR");
  if (e.code === "Tab") {
    free = !free;
    hud.setFree(free);
  }
  hud.key(e.code);
  if (e.code === "KeyF") out.hidden = !out.hidden;
  if (e.code === "KeyG") toggle();
};
canvas.onkeyup = (e) => {
  keys.delete(e.code);
  if (e.code === "KeyR") hud.stopMining();
};
canvas.onblur = window.onblur = () => {
  keys.clear();
  hud.stopMining();
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    hud.stopMining();
  }
});
canvas.onwheel = (e) => {
  e.preventDefault();
  target = T.MathUtils.clamp(
    target * Math.exp(e.deltaY * (e.deltaMode ? 0.04 : 0.001)),
    3.25,
    22,
  );
};
const axis = (a: string, b: string) =>
  Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
let previous = performance.now(),
  sample = previous,
  frames = 0,
  acc = 0,
  cameraAcc = 0;
const info = context.getExtension("WEBGL_debug_renderer_info");
const gpu = context.getParameter(
  info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER,
);
function frame(now: number) {
  const dt = hud.paused()
    ? 0
    : Math.min(0.25, Math.max(0, now - previous) / 1000);
  previous = now;
  cameraAcc += dt;
  while (cameraAcc >= step) {
    angle += axis("X", "Z") * step * 1.65;
    if (free) move(focus, axis("D", "A"), axis("S", "W"), angle, true);
    cameraAcc -= step;
  }
  const rate = hud.speed;
  acc += dt * rate;
  let elapsed = 0;
  while (acc >= step && !hud.paused() && hud.speed) {
    if (!free)
      move(
        hud.game.player,
        axis("D", "A"),
        axis("S", "W"),
        angle,
        false,
        obstacles(hud.game),
        hud.game.world.remote,
      );
    hud.simulate(keys.has("KeyR"));
    elapsed += step;
    acc -= step;
    if (hud.speed !== rate || !hud.game.vitals.health) {
      acc = 0;
      break;
    }
  }
  if (elapsed) hud.tick(elapsed);
  const player = hud.game.player;
  const simulated = dt * hud.speed;
  const workers = drawCrew(hud.game, hud.drill, simulated);
  drawFauna(hud.game, simulated);
  drawVeins(hud.game, workers, simulated);
  landscape.time.value += simulated;
  landscape.clearSites(hud.game.base.sites);
  const follow = 1 - Math.exp(-8 * dt);
  if (!free) {
    focus.x += (player.x - focus.x) * follow;
    focus.z += (player.z - focus.z) * follow;
  }
  height += (target - height) * follow;
  camera.top = height / 2;
  camera.right = (camera.top * innerWidth) / innerHeight;
  camera.left = -camera.right;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  camera.position.set(
    focus.x + 24 * Math.sin(angle),
    29,
    focus.z + 24 * Math.cos(angle),
  );
  camera.lookAt(focus.x, 0.72, focus.z);
  camera.updateMatrixWorld();
  props.draw(hud.game, hud.update(angle));
  drawBase(
    hud.game,
    simulated,
    angle,
    hud.camp.plan(hud.camp.selected ? groundPoint() : undefined),
  );
  drawRegion(hud.game);
  renderer.render(scene, camera);
  frames++;
  if (now - sample >= 1000) {
    const ms = (now - sample) / frames;
    const { calls, triangles } = renderer.info.render;
    out.textContent = [
      (1000 / ms).toFixed(1) +
        " FPS · " +
        ms.toFixed(1) +
        " ms · " +
        calls +
        " calls · " +
        triangles +
        " triangles",
      gpu,
      quality.textContent + " · " + canvas.width + "×" + canvas.height,
      "X " + player.x.toFixed(2) + " Z " + player.z.toFixed(2),
      ...zones.map((id) => {
        const c = hud.game.ecology[id];
        return (
          veins[id].name +
          " · " +
          reactions[c.stage].name +
          "\nВозд. " +
          c.exposure.toFixed(2) +
          " · память " +
          c.memory.toFixed(3)
        );
      }),
    ].join("\n");
    frames = 0;
    sample = now;
  }
  requestAnimationFrame(frame);
}
hud.start().then(() => {
  previous = sample = performance.now();
  requestAnimationFrame(frame);
});
