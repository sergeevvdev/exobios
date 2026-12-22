import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
export function geometry() {
  const parts: T.BufferGeometry[] = [];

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
  return { add, box, finish: () => mergeGeometries(parts) };
}
