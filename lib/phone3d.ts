import {
  AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, Material, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape, ShapeGeometry, SRGBColorSpace, TorusGeometry, WebGLRenderer,
} from "three";
import type { Cam, Model } from "./models";

// The phones are drawn from the measurements in lib/models.ts; no manufacturer's pictures, 3D files or logos are used.
// One unit is 10 mm. The screen faces +z; seen from behind, "left" is +x.
const U = 0.1;

export type View = "front" | "back" | "side" | "flat" | "closed";
type Pose = { yaw: number; pitch: number; roll: number; fold: number };
const POSE: Record<View, Pose> = {
  front: { yaw: 0.32, pitch: 0.06, roll: 0, fold: 0.1 }, back: { yaw: Math.PI + 0.42, pitch: 0.06, roll: 0, fold: 0.1 },
  side: { yaw: Math.PI / 2 + 0.06, pitch: 0.04, roll: 0, fold: 0.75 }, flat: { yaw: 0.1, pitch: -0.5, roll: Math.PI / 2, fold: 0 }, closed: { yaw: Math.PI / 2, pitch: 0.1, roll: 0, fold: Math.PI / 2 },
};

/** A rectangle from (x0, y0) to (x1, y1) with its own radius at each corner: bottom left, bottom right, top right, top left. */
function rect(x0: number, y0: number, x1: number, y1: number, r: number | number[]) {
  const max = Math.min(x1 - x0, y1 - y0) / 2, [a, b, c, d] = (typeof r === "number" ? [r, r, r, r] : r).map((v) => Math.max(0.0001, Math.min(v, max)));
  const s = new Shape(), k = 0.6;
  s.moveTo(x0 + a, y0); s.lineTo(x1 - b, y0); s.bezierCurveTo(x1 - b + b * k, y0, x1, y0 + b - b * k, x1, y0 + b);
  s.lineTo(x1, y1 - c); s.bezierCurveTo(x1, y1 - c + c * k, x1 - c + c * k, y1, x1 - c, y1);
  s.lineTo(x0 + d, y1); s.bezierCurveTo(x0 + d - d * k, y1, x0, y1 - d + d * k, x0, y1 - d);
  s.lineTo(x0, y0 + a); s.bezierCurveTo(x0, y0 + a - a * k, x0 + a - a * k, y0, x0 + a, y0);
  return s;
}

type Lens = [x: number, y: number, r: number];
type Layout = { isl?: [x: number, y: number, w: number, h: number, r: number]; lens: Lens[]; flash: [number, number]; lidar?: [number, number]; ring?: boolean };
const col = (x: number, ys: number[], r: number): Lens[] => ys.map((y) => [x, y, r]);
/** Camera layouts in mm from the top left corner of the back. */
function layout(cam: Cam, w: number): Layout {
  switch (cam) {
    case "ip1": return { lens: [[10.5, 10.5, 4.4]], flash: [19.5, 10.5], ring: true };
    case "ipxr": return { lens: [[12.5, 12.5, 6]], flash: [12.5, 24], ring: true };
    case "ip2h": return { isl: [5, 5, 24.5, 11.5, 5.7], lens: [[10.8, 10.7, 4.6], [23.3, 10.7, 4.6]], flash: [33.5, 10.7] };
    case "ip2v": return { isl: [5, 5, 12, 27.5, 6], lens: col(11, [11, 26.5], 4.8), flash: [11, 18.8] };
    case "ip11": return { isl: [4, 4, 29, 29, 8], lens: col(12, [12, 25], 5.7), flash: [25, 12] };
    case "ip13": return { isl: [4, 4, 30.5, 30.5, 8.5], lens: [[12.4, 12.4, 6.6], [26, 26, 6.6]], flash: [26, 12.4] };
    case "ippro": return { isl: [4, 4, 31.5, 31.5, 8.5], lens: [[12, 12, 6.3], [12, 27.2, 6.3], [25.8, 19.6, 6.3]], flash: [27, 9.5], lidar: [27, 30] };
    case "ippro13": return { isl: [3.5, 3.5, 37, 37, 10], lens: [[13, 13, 7.6], [13, 31, 7.6], [29.5, 22, 7.6]], flash: [31.3, 9.6], lidar: [31.3, 34.6] };
    case "ip16": return { isl: [4.5, 4.5, 16, 34, 8], lens: col(12.5, [12.8, 30], 6.7), flash: [27, 12.5] };
    case "ip16e": return { lens: [[13.5, 13.5, 6.8]], flash: [26, 13.5], ring: true };
    case "ipair": return { isl: [3.2, 3.6, w - 6.4, 20, 10], lens: [[14.5, 13.6, 7.4]], flash: [w - 14, 13.6] };
    case "ip17p": return { isl: [3, 3.4, w - 6, 38.5, 11.5], lens: [[14.2, 13.8, 7.9], [14.2, 31.6, 7.9], [31, 22.7, 7.9]], flash: [w - 13, 12.6], lidar: [w - 13, 33] };
    case "ipduo": return { isl: [3.2, 3.6, 76, 18.5, 9.2], lens: [[13.4, 12.8, 6.8], [30.5, 12.8, 6.8]], flash: [68, 12.8] };
    case "s20": return { isl: [5.5, 5.5, 20, 38, 5], lens: col(12.4, [13, 24.5, 36], 4.4), flash: [20.5, 13] };
    case "s20u": return { isl: [5, 5.5, 27, 51, 5.5], lens: [[13.4, 14.5, 5.6], [13.4, 29, 5.6], [13.4, 44, 5.6]], flash: [25.5, 14] };
    case "s21": return { isl: [0.9, 0.9, 22, 44, 8], lens: col(11.5, [11.5, 24, 36.5], 4.9), flash: [28, 11.5] };
    case "s21u": return { isl: [0.9, 0.9, 34, 50, 8], lens: [...col(12.3, [12.5, 27, 41.5], 6), [27, 20, 3.8], [27, 32.5, 3.8]], flash: [27, 10.5] };
    case "sep3": return { lens: col(12.2, [13, 27.2, 41.4], 5.9), flash: [24, 13], ring: true };
    case "sep2": return { lens: col(12.6, [13.6, 29.5], 6.4), flash: [25, 13.6], ring: true };
    case "sepu": return { lens: [...col(13, [14, 31, 48], 7.3), [30.5, 22.5, 4.7], [30.5, 39.5, 4.7]], flash: [30.5, 12], ring: true };
    case "pill3": return { isl: [4.8, 5.4, 14.8, 43, 7.4], lens: col(12.2, [12.9, 26.9, 40.9], 5.6), flash: [26, 12.9] };
    case "pill2": return { isl: [4.8, 5.4, 15.4, 31, 7.7], lens: col(12.5, [13.2, 28.7], 6), flash: [27, 13.2] };
    case "s26u": return { isl: [4.6, 5, 18, 52, 9], lens: [...col(13.6, [14.2, 31, 47.8], 7.2), [31.5, 22.6, 4.6], [31.5, 39.4, 4.6]], flash: [31.5, 11.6] };
    case "a52": return { isl: [5.5, 5.5, 22, 38, 6], lens: [[13.4, 13.8, 4.9], [13.4, 26, 4.9], [13.4, 37, 3.2], [22, 32, 2.6]], flash: [22, 13.8] };
    case "flip3": return { isl: [5, 5.5, 11.5, 23, 5.6], lens: col(10.7, [11.4, 22.6], 4.4), flash: [10.7, 32.5] };
    case "flip5": return { lens: [[12, 12, 5.6], [27, 12, 5.6]], flash: [37, 12], ring: true };
    case "fold2": return { isl: [5, 5.5, 23, 44, 5.5], lens: col(13, [14, 27.5, 41], 5.2), flash: [22.5, 14] };
    case "fold3": return { isl: [4.6, 5.2, 14.4, 43, 7.2], lens: col(11.8, [12.6, 26.7, 40.8], 5.5), flash: [25, 12.6] };
    case "fold8": return { isl: [4.6, 5.2, 14.4, 29.4, 7.2], lens: col(11.8, [12.6, 27.2], 5.5), flash: [25, 12.6] };
  }
}

/** The picture on the screens: soft folds of light in the phone's own colour. */
function wallpaper(hex: string, wide: boolean) {
  const c = document.createElement("canvas"), W = (c.width = wide ? 900 : 560), H = (c.height = wide ? 760 : 1180), g = c.getContext("2d")!;
  const base = new Color(hex), hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const s = hsl.s < 0.16 ? hsl.s * 45 : Math.min(58, hsl.s * 80 + 8), tone = (l: number, a = 1) => `hsla(${hsl.h * 360},${s}%,${l}%,${a})`;
  g.fillStyle = tone(4); g.fillRect(0, 0, W, H);
  // Four broad folds, each lit along its upper edge.
  [[0.62, 0.05, 0.5], [0.8, 0.3, 0.42], [0.98, 0.52, 0.34], [1.12, 0.78, 0.26]].forEach(([from, to, lum]) => {
    const y0 = H * from, y1 = H * to, p = new Path2D();
    p.moveTo(-20, y0); p.bezierCurveTo(W * 0.42, y0 + H * 0.06, W * 0.46, y1 + H * 0.02, W + 20, y1); p.lineTo(W + 20, H + 20); p.lineTo(-20, H + 20); p.closePath();
    const f = g.createLinearGradient(W * 0.3, (y0 + y1) / 2 - H * 0.12, W * 0.62, (y0 + y1) / 2 + H * 0.3);
    f.addColorStop(0, tone(lum * 165)); f.addColorStop(0.22, tone(lum * 105)); f.addColorStop(0.62, tone(lum * 42)); f.addColorStop(1, tone(5));
    g.save(); g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 70; g.shadowOffsetY = -20; g.fillStyle = f; g.fill(p); g.restore();
  });
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** xmobail's own X, cut like the one on the shop's sign, about one unit tall and centred. */
function xShapes(k: number) {
  const P = [[[325, 210], [460, 210], [583, 362], [450, 522], [325, 522], [447, 366]], [[568, 210], [707, 210], [585, 358], [519, 272]], [[585, 372], [705, 522], [580, 522], [521, 450]]];
  return P.map((poly) => { const s = new Shape(); poly.forEach(([x, y], i) => { const X = ((x - 516) / 312) * k, Y = (-(y - 366) / 312) * k; if (i) s.lineTo(X, Y); else s.moveTo(X, Y); }); s.closePath(); return s; });
}

/** A soft fall of light down the back, which flat glass would otherwise lack. */
function sheen() {
  const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = 64; c.height = 128;
  const f = g.createLinearGradient(64, 0, 6, 128); f.addColorStop(0, "#fff"); f.addColorStop(0.45, "#e6e6e6"); f.addColorStop(1, "#b2b2b2");
  g.fillStyle = f; g.fillRect(0, 0, 64, 128);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

type Kit = { frame: Material; back: Material; island: Material; metal: Material; glass: Material; lens: Material; black: Material; flash: Material; mark: Material; screen: Material; coverScreen: Material; line: Material };
function kit(m: Model, hex: string): Kit {
  const base = new Color(hex), l = { h: 0, s: 0, l: 0 }; base.getHSL(l);
  const metal = base.clone().lerp(new Color(l.l > 0.5 ? "#ffffff" : "#8d8f94"), l.l > 0.5 ? 0.15 : 0.22);
  const solid = m.cam === "ip17p";
  const wide = !!m.fold && m.fold === "book";
  return {
    frame: new MeshPhysicalMaterial({ color: metal, metalness: 0.85, roughness: solid ? 0.42 : 0.26, clearcoat: 0.2 }),
    back: new MeshPhysicalMaterial({ map: sheen(), color: base, metalness: solid ? 0.55 : 0.12, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
    island: new MeshPhysicalMaterial({ color: base.clone().lerp(new Color("#ffffff"), 0.05), metalness: solid ? 0.6 : 0.25, roughness: solid ? 0.4 : 0.16, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    metal: new MeshStandardMaterial({ color: metal.clone().lerp(new Color("#c9ccd2"), 0.35), metalness: 1, roughness: 0.2 }),
    glass: new MeshPhysicalMaterial({ color: "#050506", roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 }),
    lens: new MeshPhysicalMaterial({ color: "#0b1230", roughness: 0.05, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 1, iridescenceIOR: 1.8 }),
    black: new MeshBasicMaterial({ color: "#010102" }), flash: new MeshStandardMaterial({ color: "#fff3d6", roughness: 0.3, emissive: "#6b6250", emissiveIntensity: 0.4 }),
    mark: new MeshPhysicalMaterial({ color: base.clone().lerp(new Color(l.l > 0.5 ? "#6b6e75" : "#ffffff"), 0.24), metalness: 0.8, roughness: 0.22 }),
    screen: new MeshBasicMaterial({ map: wallpaper(hex, wide), toneMapped: false }), coverScreen: new MeshBasicMaterial({ map: wallpaper(hex, false), toneMapped: false }),
    line: new MeshStandardMaterial({ color: metal.clone().multiplyScalar(0.62), metalness: 0.4, roughness: 0.6 }),
  };
}

/** Texture coordinates over the whole screen, so that the halves of a foldable share one picture. */
function mapTo(g: BufferGeometry, x0: number, y0: number, x1: number, y1: number, flip = false) {
  const p = g.getAttribute("position"), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - x0) / (x1 - x0); uv[i * 2] = flip ? 1 - u : u; uv[i * 2 + 1] = (p.getY(i) - y0) / (y1 - y0); }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  return g;
}
type Box = { x0: number; y0: number; x1: number; y1: number; r: number[] };
const inset = (b: Box, by: number[]): Box => ({ x0: b.x0 + by[3], y0: b.y0 + by[2], x1: b.x1 - by[1], y1: b.y1 - by[0], r: b.r.map((v) => (v < 0.05 ? v : Math.max(0.06, v - Math.max(...by)))) });
const flatMesh = (b: Box, z: number, m: Material, back = false) => { const g = new ShapeGeometry(rect(b.x0, b.y0, b.x1, b.y1, b.r), 14); if (back) g.scale(-1, 1, -1), g.scale(-1, 1, 1); const x = new Mesh(g, m); x.position.z = z; if (back) g.index && g.setIndex([...g.index.array].reverse()), g.computeVertexNormals(); return x; };

const shaded = (b: Box, z: number, k: Kit) => { const x = flatMesh(b, z, k.back, true); mapTo(x.geometry, b.x0, b.y0, b.x1, b.y1); return x; };

function slab(b: Box, d: number, round: number, k: Kit) {
  const bt = Math.max(0.045, d * (0.1 + 0.36 * round)), bs = Math.max(0.045, Math.min(0.24, 0.05 + 0.2 * round));
  const i = { ...b, r: b.r };
  const g = new ExtrudeGeometry(rect(i.x0, i.y0, i.x1, i.y1, i.r), { depth: d - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: 7, curveSegments: 18 });
  g.translate(0, 0, -d / 2 + bt);
  return { mesh: new Mesh(g, k.frame), edge: bs };
}

function cameras(g: Group, m: Model, k: Kit, right: number, top: number, z: number) {
  const L = layout(m.cam, m.w), at = (x: number, y: number): [number, number] => [right - x * U, top - y * U];
  let base = 0;
  if (L.isl) {
    const [x, y, w, h, r] = L.isl, [px, py] = at(x, y);
    base = m.cam === "ip17p" || m.cam === "ipair" || m.cam === "ipduo" ? 0.24 : m.cam === "a52" ? 0.05 : 0.13;
    const s = new ExtrudeGeometry(rect(px - w * U, py - h * U, px, py, r * U), { depth: base, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 5, curveSegments: 18 });
    const isl = new Mesh(s, k.island); isl.position.z = z - base - 0.05; g.add(isl);
    base += 0.05;
  }
  const disc = (x: number, y: number, r: number, depth: number, mat: Material, zz: number) => { const c = new Mesh(new CylinderGeometry(r, r, depth, 48), mat); c.rotation.x = Math.PI / 2; const [px, py] = at(x, y); c.position.set(px, py, zz - depth / 2); g.add(c); return c; };
  for (const [x, y, rr] of L.lens) {
    const r = rr * U, h = r * 0.24, z0 = z - base;
    disc(x, y, r, h, k.metal, z0);
    const [px, py] = at(x, y);
    const rim = new Mesh(new TorusGeometry(r * 0.93, r * 0.07, 12, 56), k.metal); rim.position.set(px, py, z0 - h); g.add(rim);
    disc(x, y, r * 0.88, 0.012, k.glass, z0 - h);
    const inner = new Mesh(new TorusGeometry(r * 0.56, r * 0.035, 10, 48), k.line); inner.position.set(px, py, z0 - h - 0.013); g.add(inner);
    disc(x, y, r * 0.5, 0.01, k.black, z0 - h - 0.012);
    disc(x, y, r * 0.34, 0.012, k.lens, z0 - h - 0.02);
    const glint = new Mesh(new CircleGeometry(r * 0.07, 16), k.flash); glint.rotation.y = Math.PI; glint.position.set(px + r * 0.16, py + r * 0.17, z0 - h - 0.036); g.add(glint);
  }
  const fz = z - (L.isl && L.flash[0] < L.isl[0] + L.isl[2] && L.flash[1] < L.isl[1] + L.isl[3] ? base : 0);
  disc(L.flash[0], L.flash[1], 0.24, 0.02, k.flash, fz);
  if (L.lidar) disc(L.lidar[0], L.lidar[1], 0.26, 0.02, k.black, z - base);
}

const button = (g: Group, k: Kit, x: number, y: number, len: number, d: number) => {
  const b = new Mesh(new ExtrudeGeometry(rect(-0.13 * Math.min(1, d / 0.7), -len / 2, 0.13 * Math.min(1, d / 0.7), len / 2, 0.12), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), k.frame);
  b.rotation.y = (Math.sign(x) * Math.PI) / 2; b.position.set(x, y, 0); g.add(b);
};
const onScreen = (g: Group, k: Kit, z: number, x: number, y: number, w: number, h: number, r: number | number[]) => { const c = new Mesh(new ShapeGeometry(rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, r), 12), k.black); c.position.z = z; g.add(c); };

export type Phone = { group: Group; w: number; h: number; d: number; foldTo: (a: number) => void; free: () => void; model: Model };
export function buildPhone(m: Model, hex: string): Phone {
  const k = kit(m, hex), outer = new Group(), inner = new Group(), group = inner, w = m.w * U, h = m.h * U, d = m.d * U, r = m.r * U;
  outer.add(inner);
  let foldTo = (_: number) => {};
  if (!m.fold) {
    const box: Box = { x0: -w / 2, y0: -h / 2, x1: w / 2, y1: h / 2, r: [r, r, r, r] };
    const { mesh, edge } = slab(box, d, m.round, k); group.add(mesh);
    const e = edge + 0.005, face = inset(box, [e, e, e, e]), zf = d / 2 + 0.004;
    group.add(flatMesh(face, zf, k.glass));
    const b = Math.max(0.05, m.bezel * U - edge), chin = m.front === "tear" ? 0.62 : m.brand === "Samsung" && m.bezel > 2.9 ? 0.46 : 0;
    const scr = m.front === "home" ? { ...inset(face, [1.55, b, 1.55, b]), r: [0.001, 0.001, 0.001, 0.001] } : inset(face, [b, b, Math.max(b, chin - edge), b]);
    const s = flatMesh(scr, zf + 0.004, k.screen); mapTo(s.geometry, scr.x0, scr.y0, scr.x1, scr.y1); group.add(s);
    const z = zf + 0.007, top = scr.y1;
    if (m.front === "home") { const ring = new Mesh(new TorusGeometry(0.52, 0.035, 10, 48), k.metal); ring.position.set(0, -h / 2 + 0.95, zf); group.add(ring); onScreen(group, k, z, 0, h / 2 - 0.85, 1.1, 0.12, 0.06); }
    if (m.front === "notch") onScreen(group, k, z, 0, top - 0.24, 3.5, 0.6, [0.24, 0.24, 0.01, 0.01]);
    if (m.front === "notch2") onScreen(group, k, z, 0, top - 0.24, 2.6, 0.62, [0.24, 0.24, 0.01, 0.01]);
    if (m.front === "island") onScreen(group, k, z, 0, top - 0.62, m.cam === "ip17p" && m.year === 2026 ? 1.55 : 2.05, 0.6, 0.3);
    if (m.front === "hole") onScreen(group, k, z, 0, top - 0.42, 0.38, 0.38, 0.19);
    if (m.front === "tear") onScreen(group, k, z, 0, top - 0.24, 0.62, 0.62, [0.3, 0.3, 0.01, 0.01]);
    const zb = -d / 2 - 0.004;
    group.add(shaded(face, zb, k));
    if (m.cam === "ip17p") { const p: Box = { x0: -w / 2 + 0.75, x1: w / 2 - 0.75, y0: -h / 2 + 0.85, y1: h / 2 - 4.75, r: [0.85, 0.85, 0.85, 0.85] }; group.add(flatMesh(p, zb - 0.004, k.island, true)); }
    cameras(group, m, k, w / 2, h / 2, zb);
    mark(group, k, 0, m.cam === "ip17p" ? -1.3 : m.brand === "Apple" ? 0 : -h * 0.2, zb - 0.01, 1.45);
    const X = w / 2 - 0.01;
    button(group, k, X, h * 0.16, m.brand === "Apple" ? 1.7 : 1.1, d);
    if (m.brand === "Apple") { button(group, k, -X, h * 0.23, 1.05, d); button(group, k, -X, h * 0.14, 1.05, d); button(group, k, -X, h * 0.32, 0.5, d); if (m.year >= 2024 && !/SE|e$/.test(m.name)) button(group, k, X, -h * 0.12, 1.6, d); }
    else button(group, k, X, h * 0.28, 2.1, d);
    if (m.brand === "Apple" ? m.year >= 2020 && m.front !== "home" : m.round < 0.5) for (const y of [h / 2 - 1.55, -h / 2 + 1.55]) for (const x of [-1, 1]) { const a = new Mesh(new PlaneGeometry(d * 0.86, 0.06), k.line); a.rotation.y = (x * Math.PI) / 2; a.position.set(x * (w / 2 + 0.002), y, 0); group.add(a); }
    port(group, k, 0, -h / 2, d);
  } else {
    const book = m.fold === "book", halves: Group[] = [], b = m.bezel * U;
    for (const s of [-1, 1] as const) {
      // s = 1 is the half that carries the cameras: the right one of a book, seen from the front, or the top one of a flip.
      const box: Box = book ? { x0: s < 0 ? -w / 2 : 0.02, x1: s < 0 ? -0.02 : w / 2, y0: -h / 2, y1: h / 2, r: s < 0 ? [r, 0.06, 0.06, r] : [0.06, r, r, 0.06] }
        : { x0: -w / 2, x1: w / 2, y0: s < 0 ? -h / 2 : 0.02, y1: s < 0 ? -0.02 : h / 2, r: s < 0 ? [r, r, 0.06, 0.06] : [0.06, 0.06, r, r] };
      const pivot = new Group(), g = new Group(); pivot.position.z = d / 2; g.position.z = -d / 2; pivot.add(g); group.add(pivot); halves.push(pivot);
      const { mesh, edge } = slab(box, d, m.round * 0.6, k); g.add(mesh);
      const e = edge + 0.005, hinge = 0.0, sides = book ? (s < 0 ? [e, hinge, e, e] : [e, e, e, hinge]) : s < 0 ? [hinge, e, e, e] : [e, e, hinge, e], z = d / 2 + 0.004;
      const face = inset(box, sides); g.add(flatMesh(face, z, k.glass));
      const bb = Math.max(0.05, b - edge), f0: Box = { ...face, ...(book ? (s < 0 ? { x1: 0 } : { x0: 0 }) : s < 0 ? { y1: 0 } : { y0: 0 }) };
      const scr = inset(f0, sides.map((v) => (v === hinge ? 0 : bb))); scr.r = scr.r.map((v) => (v < 0.07 ? 0.001 : v));
      const q = flatMesh(scr, z + 0.004, k.screen); mapTo(q.geometry, -w / 2 + b, -h / 2 + b, w / 2 - b, h / 2 - b); g.add(q);
      if (book ? s > 0 : s > 0) onScreen(g, k, z + 0.008, book ? w / 4 : 0, h / 2 - b - 0.35, 0.36, 0.36, 0.18);
      const zb = -d / 2 - 0.004, all = [e, e, e, e], rear = inset(box, all);
      if (s > 0) {
        g.add(book || m.cam === "flip3" ? shaded(rear, zb, k) : flatMesh(rear, zb, k.glass, true));
        if (!book && m.cam === "flip5") { const c = inset(rear, [0.12, 0.12, 0.12, 0.12]), p = flatMesh(c, zb - 0.004, k.coverScreen, true); mapTo(p.geometry, c.x0, c.y0 - 4, c.x1, c.y1 + 4, true); g.add(p); }
        if (m.cam === "flip3") { const wide = m.cover! > 1.5 ? 4.6 : 2.6, c: Box = { x0: w / 2 - 1.9 - wide, x1: w / 2 - 1.9, y0: h / 2 - 2.85, y1: h / 2 - 0.55, r: [0.35, 0.35, 0.35, 0.35] }; g.add(flatMesh(c, zb - 0.004, k.glass, true)); }
        cameras(g, m, k, w / 2, h / 2, zb);
        if (book) mark(g, k, w / 4, -h * 0.12, zb - 0.01, 1.3);
      } else {
        g.add(book ? flatMesh(rear, zb, k.glass, true) : shaded(rear, zb, k));
        if (book) {
          const c = inset(rear, [0.12, 0.12, 0.12, 0.12]), p = flatMesh(c, zb - 0.004, k.coverScreen, true); mapTo(p.geometry, c.x0, c.y0, c.x1, c.y1, true); g.add(p);
          const hole = new Mesh(new CircleGeometry(0.19, 28), k.black); hole.rotation.y = Math.PI; hole.position.set(-w / 4, h / 2 - 0.75, zb - 0.009); g.add(hole);
        } else mark(g, k, 0, -h / 4, zb - 0.01, 1.3);
      }
      if (s > 0) { button(g, k, w / 2 - 0.01, h * (book ? 0.1 : 0.2), 1.1, d); button(g, k, w / 2 - 0.01, h * (book ? 0.24 : 0.33), 1.7, d); }
      else if (!book) port(g, k, 0, -h / 2, d);
    }
    const spine = new Mesh(new CylinderGeometry(d * 0.42, d * 0.42, (book ? h : w) - r * 0.8, 24), k.frame); if (!book) spine.rotation.z = Math.PI / 2; spine.position.z = -d * 0.07; group.add(spine);
    foldTo = (a) => { for (const [i, p] of halves.entries()) { const s = i ? 1 : -1; if (book) p.rotation.y = -s * a; else p.rotation.x = s * a; } spine.position.z = -d * 0.07 - Math.sin(a) * d * 0.1; inner.position.z = -Math.sin(a) * (book ? w : h) * 0.25; };
  }
  return {
    group: outer, w, h, d, foldTo, model: m,
    free: () => { group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); for (const x of Object.values(k)) { (x as MeshBasicMaterial).map?.dispose(); x.dispose(); } },
  };
}
function mark(g: Group, k: Kit, x: number, y: number, z: number, size: number) { const s = new Mesh(new ShapeGeometry(xShapes(size)), k.mark); s.rotation.y = Math.PI; s.position.set(x, y, z); g.add(s); }
function port(g: Group, k: Kit, x: number, y: number, d: number) {
  const p = new Mesh(new ShapeGeometry(rect(-0.45, -0.13, 0.45, 0.13, 0.13), 10), k.black); p.rotation.x = Math.PI / 2; p.position.set(x, y - 0.002, 0); g.add(p);
  if (d > 0.5) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const c = new Mesh(new CircleGeometry(0.06, 14), k.black); c.rotation.x = Math.PI / 2; c.position.set(x + s * (1.05 + i * 0.24), y - 0.002, 0); g.add(c); }
}

/** A dark studio with long soft lights: it exists only as reflections on the glass and metal. */
function studio(r: WebGLRenderer) {
  const s = new Scene(); s.background = new Color("#0b0c0e");
  const light = (x: number, y: number, z: number, w: number, h: number, v: number, tint = "#ffffff") => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(v), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  light(0, 9, 2, 12, 5, 6); light(-9, 2, 4, 3, 13, 5, "#eaf1ff"); light(9, 1, 3, 2, 13, 6, "#fff3e6"); light(4, 3, 9, 4, 6, 1.6); light(-7, 1, -7, 4, 12, 4, "#eaf1ff"); light(7, 2, -8, 4, 12, 4); light(0, -9, 0, 12, 4, 0.8);
  const p = new PMREMGenerator(r), t = p.fromScene(s, 0.035).texture; p.dispose();
  s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } });
  return t;
}

export type Stage = {
  show: (m: Model, hex: string, turn?: boolean) => void; look: (v: View) => void; drag: (dx: number, dy: number) => void; spin: (on: boolean) => void;
  visible: (on: boolean) => void; size: () => void; still: (v: View, extra?: Partial<Pose>) => void; free: () => void;
};
/** `sign` puts the shop's X, in polished metal, behind a phone that lies on its side: the picture that opens the page. */
export function createStage(canvas: HTMLCanvasElement, { sign = false, still = false, onManual }: { sign?: boolean; still?: boolean; onManual?: () => void } = {}): Stage {
  const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: still });
  r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 1.05;
  const scene = new Scene(); scene.environment = studio(r); scene.environmentIntensity = 0.95;
  const cam = new PerspectiveCamera(20, 1, 1, 200), key = new DirectionalLight("#ffffff", 1.1); key.position.set(-4, 7, 10); scene.add(key, new AmbientLight("#ffffff", 0.22));
  const root = new Group(); scene.add(root);
  let phone: Phone | undefined, view: View = sign ? "flat" : "front", W = 1, H = 1, frame = 0, seen = true, turning = false, last = 0, mark3d: Group | undefined;
  const now: Pose & { s: number } = { ...POSE[view], s: 1 }, aim: Pose = { ...POSE[view] };
  if (sign) {
    mark3d = new Group();
    // Flat metal shows one even tone, so the bands of a studio reflection are painted on its face.
    const c = document.createElement("canvas"), q = c.getContext("2d")!; c.width = c.height = 512;
    const f = q.createLinearGradient(60, 0, 420, 512);
    for (const [at, tint] of [[0, "#8d95a3"], [0.14, "#f4f6fa"], [0.27, "#9fb6d8"], [0.4, "#3d4452"], [0.5, "#5d5a5c"], [0.6, "#d8b79a"], [0.7, "#fff3e6"], [0.82, "#a8aeb9"], [1, "#4a505c"]] as const) f.addColorStop(at, tint);
    q.fillStyle = f; q.fillRect(0, 0, 512, 512);
    const paint = new CanvasTexture(c); paint.colorSpace = SRGBColorSpace;
    const face = new MeshBasicMaterial({ map: paint }), metal = new MeshPhysicalMaterial({ color: "#e4e8ee", metalness: 1, roughness: 0.18 });
    const g = new ExtrudeGeometry(xShapes(10.5), { depth: 0.9, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.16, bevelSegments: 8 });
    mapTo(g, -6.8, -5.6, 6.8, 5.6);
    mark3d.add(new Mesh(g, [face, metal])); mark3d.position.z = -5.2; scene.add(mark3d);
  }
  const need = () => {
    if (!phone) return 1;
    const tan = Math.tan((cam.fov * Math.PI) / 360) * cam.position.z * 2, vh = tan, vw = tan * cam.aspect, lying = Math.abs(Math.sin(aim.roll));
    const full = Math.cos(aim.fold), pw = phone.model.fold === "book" ? phone.w * full + phone.d : phone.w, ph = phone.model.fold === "flip" ? phone.h * full + phone.d : phone.h;
    const w = pw * (1 - lying) + ph * lying, h = ph * (1 - lying) + pw * lying;
    if (sign) return Math.min((vw * 0.8) / Math.max(h, w), (vh * 0.36) / Math.min(h, w));
    // A phone always turns inside the same frame, so models keep their true sizes against each other.
    const tall = Math.max(ph, 16.4 * (phone.model.fold ? full || 0.6 : 1));
    return lying ? Math.min((vw * 0.92) / Math.max(w, 16.4), (vh * 0.86) / h) : Math.min((vh * (still ? 0.88 : 0.8)) / tall, (vw * 0.86) / Math.max(w, phone.model.fold ? w : 8));
  };
  const apply = () => {
    if (phone) { phone.foldTo(phone.model.fold ? now.fold : 0); }
    root.rotation.set(0, 0, 0); root.rotation.order = "XYZ";
    root.rotation.x = now.pitch; root.rotation.y = 0; root.scale.setScalar(now.s);
    if (phone) { phone.group.rotation.order = "ZYX"; phone.group.rotation.set(0, now.yaw, now.roll); if (now.roll > 0.01) { phone.group.rotation.order = "XZY"; phone.group.rotation.set(now.yaw * (now.roll / (Math.PI / 2)), now.yaw * (1 - now.roll / (Math.PI / 2)), now.roll); } }
    if (mark3d) { mark3d.rotation.y = Math.sin(now.yaw) * 0.12 - 0.1; const v = Math.tan((cam.fov * Math.PI) / 360) * (cam.position.z - mark3d.position.z) * 2; mark3d.scale.setScalar(Math.min((v * 0.9) / 10.8, (v * cam.aspect * 0.92) / 13)); }
    r.render(scene, cam);
  };
  const tick = (t: number) => {
    frame = 0;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
    if (turning) aim.yaw += dt * 0.7;
    const k = 1 - Math.exp(-dt * 5.2), s = need(); let move = Math.abs(s - now.s);
    for (const p of ["yaw", "pitch", "roll", "fold"] as const) { const d = aim[p] - now[p]; now[p] += d * k; move += Math.abs(d); }
    now.s += (s - now.s) * k;
    apply();
    if ((turning || move > 0.0008) && seen) frame = requestAnimationFrame(tick); else last = 0;
  };
  const go = () => { if (still) return; if (calm) { Object.assign(now, aim, { s: need() }); apply(); return; } if (!frame && seen) frame = requestAnimationFrame(tick); };
  const size = () => {
    const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return;
    W = b.width; H = b.height; r.setPixelRatio(still ? 2 : Math.min(devicePixelRatio, 2)); r.setSize(W, H, false); cam.aspect = W / H; cam.position.z = 52; cam.updateProjectionMatrix(); now.s = need(); if (!still) { if (calm) go(); else apply(); }
  };
  const nearest = (to: number) => to + Math.round((now.yaw - to) / (2 * Math.PI)) * 2 * Math.PI;
  const pose = (v: View) => ({ ...POSE[v], ...(v === "side" && phone?.model.fold === "book" ? { fold: 0 } : v === "closed" && phone?.model.fold === "flip" ? { yaw: 0, pitch: Math.PI / 2 - 0.35 } : {}) });
  const look = (v: View) => { view = v; turning = false; Object.assign(aim, pose(v)); aim.yaw = nearest(aim.yaw); go(); };
  size();
  return {
    size, look,
    show(m, hex, turn = true) {
      const first = !phone;
      if (phone) { root.remove(phone.group); phone.free(); }
      phone = buildPhone(m, hex); root.add(phone.group);
      if (view === "closed" && !m.fold) look("front");
      if (first) now.s = need() * (calm ? 1 : 0.94);
      if (turn && !calm) now.yaw -= first ? 1.5 : 0.9;
      go(); if (!frame && !still) apply();
    },
    drag(dx, dy) { turning = false; const lying = aim.roll > 0.5; aim.yaw += lying ? dy * 0.011 : dx * 0.011; if (!lying) aim.pitch = Math.max(-0.7, Math.min(0.7, aim.pitch + dy * 0.005)); else aim.yaw += dx * 0.004; onManual?.(); go(); },
    spin(on) { turning = on; if (on) { const y = aim.yaw; Object.assign(aim, POSE.front, { yaw: y, fold: 0.1 }); } go(); },
    visible(on) { seen = on; if (on) go(); else if (frame) { cancelAnimationFrame(frame); frame = 0; last = 0; } },
    still(v, extra) { Object.assign(aim, pose(v), extra); Object.assign(now, aim, { s: need() }); apply(); },
    free() { cancelAnimationFrame(frame); phone?.free(); scene.environment?.dispose(); r.dispose(); r.forceContextLoss(); },
  };
}
