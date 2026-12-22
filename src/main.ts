import "./style.css";
import { advance } from "./survival";
import { survivalHud } from "./hud";
import { fieldSupplies } from "./props";
import * as T from "three";
import { move, step } from "./world";
import { terrain } from "./terrain";
import { suit } from "./suit";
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
const wind = terrain(scene),
  hero = suit(scene);
const props = fieldSupplies(scene);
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
function mode() {
  document.querySelector("#mode")!.textContent = free
    ? "Свободный обзор"
    : "Персонаж";
}
mode();
const hud = survivalHud(canvas, () => {
  free = false;
  keys.clear();
  mode();
  Object.assign(focus, hud.game.player);
});
canvas.focus();
canvas.onpointerdown = () => canvas.focus();
canvas.onclick = (e) => {
  if (free || hud.paused()) return;
  const target = props.hit(
    (2 * e.offsetX) / canvas.clientWidth - 1,
    1 - (2 * e.offsetY) / canvas.clientHeight,
    camera,
  );
  if (target) hud.take(target.id);
};
canvas.onkeydown = (e) => {
  if (hud.paused() || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.code === "Tab" || e.code === "Escape") e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Tab") {
    free = !free;
    hud.setFree(free);
    mode();
  }
  hud.key(e.code);
  if (e.code === "KeyF") out.hidden = !out.hidden;
  if (e.code === "KeyG") toggle();
};
canvas.onkeyup = (e) => keys.delete(e.code);
canvas.onblur = window.onblur = () => keys.clear();
canvas.onwheel = (e) => {
  e.preventDefault();
  target = T.MathUtils.clamp(
    target * Math.exp(e.deltaY * (e.deltaMode ? 0.04 : 0.001)),
    4.6,
    22,
  );
};
const axis = (a: string, b: string) =>
  Number(keys.has("Key" + a)) - Number(keys.has("Key" + b));
let previous = performance.now(),
  sample = previous,
  frames = 0,
  acc = 0,
  facing = 0.15;
const info = context.getExtension("WEBGL_debug_renderer_info");
const gpu = context.getParameter(
  info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER,
);
function frame(now: number) {
  const dt = hud.paused()
    ? 0
    : Math.min(0.25, Math.max(0, now - previous) / 1000);
  const player = hud.game.player;
  previous = now;
  acc += dt;
  const old = { ...player };
  while (acc >= step && !hud.paused()) {
    advance(hud.game, step);
    if (!hud.game.vitals.health) {
      acc = 0;
      break;
    }
    angle += axis("X", "Z") * step * 1.65;
    move(free ? focus : player, axis("D", "A"), axis("S", "W"), angle, free);
    acc -= step;
  }
  if (dt) hud.tick(dt);
  const dx = player.x - old.x,
    dz = player.z - old.z,
    distance = Math.hypot(dx, dz);
  if (distance > 0.00001) facing = Math.atan2(dx, dz);
  const diff = facing - hero.root.rotation.y;
  hero.root.rotation.y +=
    Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-17 * dt));
  hero.root.position.set(player.x, 0, player.z);
  hero.animate(distance);
  wind.value += dt;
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
  props.draw(hud.game, hud.update());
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
