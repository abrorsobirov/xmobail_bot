import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Material, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, Path, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, RepeatWrapping, Scene, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, TorusGeometry, Vector2, WebGLRenderer,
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
function rect(x0: number, y0: number, x1: number, y1: number, r: number | number[], holes: Path[] = []) {
  const max = Math.min(x1 - x0, y1 - y0) / 2, [a, b, c, d] = (typeof r === "number" ? [r, r, r, r] : r).map((v) => Math.max(0.0001, Math.min(v, max)));
  const s = new Shape(), k = 0.6; s.holes.push(...holes);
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

const ART = { earth: "", glow: "" };
type Art = Record<keyof typeof ART, Texture>;
let art: Art | undefined, coming: Promise<void> | undefined;
/** Fetches the pictures the phones need; call it before `createStage`. Where they come from is written in CLAUDE.md. */
export const loadArt = (from: Partial<typeof ART> = {}) => (coming ??= (async () => {
  const names = Object.keys(ART) as (keyof Art)[], load = new TextureLoader();
  const all = await Promise.all(names.map((n) => load.loadAsync(from[n] ?? `/site/3d/${n}.webp`)));
  for (const t of all) { t.colorSpace = SRGBColorSpace; t.anisotropy = 8; }
  art = Object.fromEntries(names.map((n, i) => [n, all[i]])) as Art;
})().catch((e) => { coming = undefined; throw e; }));

const canvasOf = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const textureOf = (c: HTMLCanvasElement) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };

/** The screen's picture: the Earth, or sheets of lit glass in the phone's own colour. Both look right on a phone lying on its side. */
function wallpaper(m: Model, hex: string) {
  const n = [...m.id].reduce((a, c) => a + c.charCodeAt(0), 0), solid = m.cam === "ip17p" || m.cam === "s26u" || m.fold;
  const kind = solid ? "glow" : n % 3 ? "glow" : "earth", src = art![kind].image as HTMLImageElement;
  const [c, g] = canvasOf(src.width, src.height);
  g.drawImage(src, 0, 0);
  if (kind === "glow") {
    // Shadows go to near black, middle tones to the phone's colour, lights almost to white.
    const hsl = { h: 0, s: 0, l: 0 }; new Color(hex).getHSL(hsl);
    const sat = hsl.s < 0.12 ? hsl.s : Math.min(0.72, hsl.s + 0.22), stop = (l: number, k: number) => new Color().setHSL(hsl.h, Math.min(1, sat * k), l).convertLinearToSRGB();
    const lut = [[0, stop(0.01, 1)], [0.3, stop(0.13, 1.1)], [0.62, stop(0.42, 1)], [1, stop(0.93, 0.8)]] as [number, Color][], map: number[][] = [];
    for (let i = 0; i < 256; i++) { const v = i / 255, j = Math.max(1, lut.findIndex(([at]) => at >= v)), [p, q] = [lut[j - 1], lut[j]], x = p[1].clone().lerp(q[1], (v - p[0]) / (q[0] - p[0])); map.push([x.r * 255, x.g * 255, x.b * 255]); }
    const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) { const x = map[px[i]]; px[i] = x[0]; px[i + 1] = x[1]; px[i + 2] = x[2]; }
    g.putImageData(d, 0, 0);
  }
  return textureOf(c);
}

/** What a locked phone shows over its picture: the time, signal, battery and the bar at the bottom. */
function lockScreen(m: Model, ratio: number) {
  const W = 720, H = Math.round(W * ratio), [c, g] = canvasOf(W, H), font = getComputedStyle(document.body).fontFamily || "sans-serif", home = m.front === "home", top = home ? 34 : 54;
  g.fillStyle = g.strokeStyle = "#fff"; g.textAlign = "center"; g.shadowColor = "rgba(0,0,0,.28)"; g.shadowBlur = 16;
  const apple = m.brand === "Apple", x0 = W - 66;
  g.font = `600 ${apple ? 176 : 164}px ${font}`; g.fillText(apple ? "9:41" : "10:30", W / 2, home ? 250 : 356);
  g.lineWidth = 3; g.globalAlpha = 0.75; g.beginPath(); g.roundRect(x0 - 46, top - 11, 42, 22, 7); g.stroke(); g.globalAlpha = 1;
  g.beginPath(); g.roundRect(x0 - 41, top - 6, 28, 12, 3); g.fill(); g.beginPath(); g.roundRect(x0 - 1, top - 4, 4, 8, 2); g.fill();
  for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(x0 - 128 + i * 9, top + 10 - (8 + i * 4), 6, 8 + i * 4, 2); g.fill(); }
  g.lineWidth = 4; g.lineCap = "round"; for (const r of [7, 14, 21]) { g.beginPath(); g.arc(x0 - 68, top + 10, r, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
  if (!home) { g.globalAlpha = 0.9; g.beginPath(); g.roundRect(W / 2 - 125, H - 26, 250, 9, 5); g.fill(); g.globalAlpha = 1; }
  if (!home && ratio > 1.6) for (const x of [116, W - 116]) {
    g.shadowBlur = 0; g.fillStyle = "rgba(30,30,34,.42)"; g.beginPath(); g.arc(x, H - 132, 50, 0, 7); g.fill(); g.fillStyle = "#fff";
    g.beginPath(); if (x < W / 2) { g.roundRect(x - 11, H - 158, 22, 13, 3); g.fill(); g.beginPath(); g.moveTo(x - 11, H - 141); g.lineTo(x + 11, H - 141); g.lineTo(x + 7, H - 131); g.lineTo(x + 7, H - 108); g.lineTo(x - 7, H - 108); g.lineTo(x - 7, H - 131); g.fill(); }
    else { g.roundRect(x - 23, H - 148, 46, 33, 8); g.roundRect(x - 9, H - 155, 18, 10, 3); g.fill(); g.fillStyle = "#4a4a4e"; g.beginPath(); g.arc(x, H - 131, 10, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, H - 131, 5.5, 0, 7); g.fill(); }
  }
  return textureOf(c);
}

let still3: { flash: Texture; shade: Texture; grain: Texture; fall: Texture } | undefined;
/** Pictures shared by all phones: the flash behind its lens, the shade around a raised part, the grain of frosted glass, and light falling off across a back. */
function shared() {
  if (still3) return still3;
  const [f, g] = canvasOf(128, 128), glow = g.createRadialGradient(60, 58, 4, 64, 64, 62);
  for (const [at, x] of [[0, "#fff3cf"], [0.16, "#e8c877"], [0.3, "#a9a294"], [0.5, "#d9d8d4"], [0.72, "#85847f"], [0.88, "#c9c8c4"], [0.95, "#5b5a58"], [1, "#1d1d1d"]] as const) glow.addColorStop(at, x);
  g.fillStyle = glow; g.fillRect(0, 0, 128, 128); g.strokeStyle = "rgba(255,255,255,.35)"; for (let r = 16; r < 56; r += 6) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
  const [s, h] = canvasOf(256, 256); h.filter = "blur(17px)"; h.fillStyle = "#000"; h.beginPath(); h.roundRect(40, 40, 176, 176, 46); h.fill();
  const [n, k] = canvasOf(256, 256), d = k.createImageData(256, 256); let seed = 7;
  for (let i = 0; i < d.data.length; i += 4) { seed = (seed * 16807) % 2147483647; d.data[i] = d.data[i + 1] = d.data[i + 2] = 118 + (seed % 20); d.data[i + 3] = 255; }
  k.putImageData(d, 0, 0);
  const grain = new CanvasTexture(n); grain.wrapS = grain.wrapT = RepeatWrapping; grain.repeat.set(5, 10);
  const [q, j] = canvasOf(256, 512), slope = j.createLinearGradient(230, 0, 40, 512);
  for (const [at, x] of [[0, "#ffffff"], [0.3, "#f4f4f4"], [0.62, "#dadadc"], [1, "#bfbfc3"]] as const) slope.addColorStop(at, x);
  j.fillStyle = slope; j.fillRect(0, 0, 256, 512);
  return (still3 = { flash: textureOf(f), shade: textureOf(s), grain, fall: textureOf(q) });
}

type Kit = { frame: Material; back: Material; panel: Material; island: Material; metal: Material; glass: Material; barrel: Material; element: Material[]; black: Material; flash: Material; screen: Material; coverScreen: Material; line: Material; shine: Material; shade: Material; ui: MeshBasicMaterial };
/** Glossy glass backs; the others are frosted glass, metal or matt plastic. */
const glossy = (m: Model) => (m.brand === "Apple" ? !/Pro|Air|Duo/.test(m.name) && m.year < 2023 : /^Galaxy (S20|S21 Ultra|A.[12456]$|A7[12]$)/.test(m.name) && m.year < 2022);
function kit(m: Model, hex: string): Kit {
  const base = new Color(hex), l = { h: 0, s: 0, l: 0 }; base.getHSL(l);
  // A black phone in a studio is never pure black.
  if (l.l < 0.05) base.lerp(new Color("#4a4c52"), 0.28);
  const solid = m.cam === "ip17p", gloss = glossy(m), t = shared(), ratio = m.fold === "book" ? m.h / m.w : (m.h - 2 * m.bezel - (m.front === "home" ? 25 : 0)) / (m.w - 2 * m.bezel);
  const metal = base.clone().lerp(new Color(l.l > 0.5 ? "#f4f4f4" : "#77797e"), solid ? 0.04 : 0.2), picture = wallpaper(m, hex);
  const back = solid ? { metalness: 0.75, roughness: 0.44, clearcoat: 0 } : gloss ? { metalness: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 } : { metalness: 0.08, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.42 };
  return {
    frame: new MeshPhysicalMaterial({ color: metal, metalness: 1, roughness: solid ? 0.36 : gloss ? 0.18 : 0.27 }),
    back: new MeshPhysicalMaterial({ color: base, map: t.fall, bumpMap: gloss ? null : t.grain, bumpScale: 0.35, ...back }),
    panel: new MeshPhysicalMaterial({ color: base.clone().multiplyScalar(0.9), map: t.fall, metalness: 0.3, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    island: new MeshPhysicalMaterial({ color: base.clone().multiplyScalar(solid ? 1 : 0.94), metalness: solid ? 0.75 : 0.1, roughness: solid ? 0.42 : gloss ? 0.42 : 0.16, clearcoat: solid ? 0 : 0.9, clearcoatRoughness: gloss ? 0.35 : 0.06 }),
    metal: new MeshStandardMaterial({ color: metal.clone().lerp(new Color("#b9bbc0"), solid ? 0.1 : 0.22), metalness: 1, roughness: 0.2 }),
    glass: new MeshPhysicalMaterial({ color: "#020203", roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }),
    barrel: new MeshPhysicalMaterial({ color: "#0b0b0d", metalness: 0.2, roughness: 0.42, side: DoubleSide }),
    // Coated glass: every lens reflects its own faint colour.
    element: ["#34397e", "#24504c", "#4a3474"].map((c) => new MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.08, clearcoat: 0.6, clearcoatRoughness: 0.02, envMapIntensity: 0.5 })),
    black: new MeshBasicMaterial({ color: "#000" }), flash: new MeshBasicMaterial({ map: t.flash }),
    // Black, so that only what it reflects is added to the picture under it.
    shine: new MeshPhysicalMaterial({ color: "#000", roughness: 0.03, transparent: true, blending: AdditiveBlending, depthWrite: false, envMapIntensity: 0.45 }),
    shade: new MeshBasicMaterial({ map: t.shade, transparent: true, opacity: l.l > 0.5 ? 0.34 : 0.55, depthWrite: false }),
    screen: new MeshBasicMaterial({ map: picture, toneMapped: false }), coverScreen: new MeshBasicMaterial({ map: picture, toneMapped: false }),
    ui: new MeshBasicMaterial({ map: lockScreen(m, ratio), transparent: true, toneMapped: false, depthWrite: false }),
    line: new MeshStandardMaterial({ color: metal.clone().multiplyScalar(0.55), metalness: 0.3, roughness: 0.6 }),
  };
}

/** Texture coordinates over the whole screen, so that the halves of a foldable share one picture. */
function mapTo(g: BufferGeometry, x0: number, y0: number, x1: number, y1: number, flip = false) {
  const p = g.getAttribute("position"), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - x0) / (x1 - x0); uv[i * 2] = flip ? 1 - u : u; uv[i * 2 + 1] = (p.getY(i) - y0) / (y1 - y0); }
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  return g;
}
/** The same, but the picture fills the screen without being stretched. */
function cover(g: BufferGeometry, x0: number, y0: number, x1: number, y1: number, flip = false) {
  const w = x1 - x0, h = y1 - y0, k = 640 / 1360, W = Math.max(w, h * k), H = W / k, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + (H - h) * 0.12;
  return mapTo(g, cx - W / 2, cy - H / 2, cx + W / 2, cy + H / 2, flip);
}
/** Openings for the camera lenses, so that one looks down into them. */
const openings = (m: Model, right: number, top: number) => layout(m.cam, m.w).lens.map(([x, y, r]) => { const p = new Path(); p.absarc(right - x * U, top - y * U, r * U * 0.9, 0, Math.PI * 2, true); return p; });
type Box = { x0: number; y0: number; x1: number; y1: number; r: number[] };
const inset = (b: Box, by: number[]): Box => ({ x0: b.x0 + by[3], y0: b.y0 + by[2], x1: b.x1 - by[1], y1: b.y1 - by[0], r: b.r.map((v) => (v < 0.05 ? v : Math.max(0.06, v - Math.max(...by)))) });
const flatMesh = (b: Box, z: number, m: Material, back = false, holes: Path[] = []) => { const g = new ShapeGeometry(rect(b.x0, b.y0, b.x1, b.y1, b.r, holes), 20); if (back) g.scale(-1, 1, -1), g.scale(-1, 1, 1); const x = new Mesh(g, m); x.position.z = z; if (back) g.index && g.setIndex([...g.index.array].reverse()), g.computeVertexNormals(); return x; };

const shaded = (b: Box, z: number, k: Kit, holes?: Path[]) => { const x = flatMesh(b, z, k.back, true, holes); mapTo(x.geometry, b.x0, b.y0, b.x1, b.y1); return x; };

function slab(b: Box, d: number, round: number, k: Kit, holes: Path[] = []) {
  const bt = Math.max(0.045, d * (0.1 + 0.36 * round)), bs = Math.max(0.045, Math.min(0.24, 0.05 + 0.2 * round));
  const g = new ExtrudeGeometry(rect(b.x0, b.y0, b.x1, b.y1, b.r, holes), { depth: d - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: 10, curveSegments: 24 });
  g.translate(0, 0, -d / 2 + bt);
  return { mesh: new Mesh(g, k.frame), edge: bs };
}

function cameras(g: Group, m: Model, k: Kit, right: number, top: number, z: number) {
  const L = layout(m.cam, m.w), at = (x: number, y: number): [number, number] => [right - x * U, top - y * U];
  const holes = openings(m, right, top); let base = 0;
  if (L.isl) {
    const [x, y, w, h, r] = L.isl, [px, py] = at(x, y);
    base = m.cam === "ip17p" || m.cam === "ipair" || m.cam === "ipduo" ? 0.24 : m.cam === "a52" ? 0.05 : 0.13;
    // Raised out of solid metal, the edge is a wide soft curve; a glass plate has a thin one.
    const e = base > 0.2 ? 0.15 : 0.05;
    const s = new ExtrudeGeometry(rect(px - w * U, py - h * U, px, py, r * U, holes), { depth: base - (base > 0.2 ? 0.1 : 0), bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 9, curveSegments: 24 });
    base += 0.05;
    const isl = new Mesh(s, k.island); isl.position.z = z - base + e; g.add(isl);
  }
  const face = (x: number, y: number, r: number, mat: Material, zz: number) => { const f = new Mesh(new CircleGeometry(r, 56), mat); f.rotation.y = Math.PI; const [px, py] = at(x, y); f.position.set(px, py, zz); g.add(f); };
  const shade = (x: number, y: number, w: number, h: number, zz: number) => { const p = new Mesh(new PlaneGeometry(w * U * 1.45, h * U * 1.45), k.shade); p.rotation.y = Math.PI; const [px, py] = at(x, y); p.position.set(px, py - 0.06, zz); g.add(p); };
  if (L.isl) shade(L.isl[0] + L.isl[2] / 2, L.isl[1] + L.isl[3] / 2, L.isl[2], L.isl[3], z - 0.002);
  for (const [i, [x, y, rr]] of L.lens.entries()) {
    const r = rr * U, h = r * 0.26, z0 = z - base, [px, py] = at(x, y);
    shade(x, y, rr * 2.15, rr * 2.15, z0 - 0.004);
    // Profiles turned round the lens: [distance from its centre, height above the back], both as parts of its radius.
    const turn = (pts: number[][], mat: Material) => { const t = new Mesh(new LatheGeometry(pts.map(([a, b]) => new Vector2(a * r, b * r)), 72), mat); t.rotation.x = -Math.PI / 2; t.position.set(px, py, z0); g.add(t); };
    const H = 0.26, deep = Math.min(0.62, (m.d * U * 0.8) / r);
    turn([[1.02, -0.02], [1, 0.03], [1, H - 0.07], [0.985, H - 0.025], [0.95, H], [0.9, H], [0.875, H - 0.015], [0.87, H - 0.07]], k.metal);
    turn([[0.88, H - 0.05], [0.64, H - 0.05], [0.625, H - 0.07]], k.barrel);
    turn([[0.625, H - 0.07], [0.6, H - 0.2], [0.53, H - 0.21], [0.52, H - 0.225], [0.5, H - 0.36], [0.42, H - 0.37], [0.41, H - 0.385], [0.39, H - deep], [0, H - deep]], k.barrel);
    for (const [at, size, bend, mat] of [[deep - 0.02, 0.4, 0.62, k.element[i % 3]], [deep - 0.13, 0.2, 0.26, k.element[i % 3]]] as const) { const e = new Mesh(new SphereGeometry(bend * r, 40, 14, 0, Math.PI * 2, 0, Math.asin(size / bend)), mat); e.rotation.x = -Math.PI / 2; e.position.set(px, py, z0 - (H - at - bend * Math.cos(Math.asin(size / bend))) * r); g.add(e); }
    face(x, y, r * 0.875, k.shine, z0 - h + 0.01);
  }
  const fz = z - (L.isl && L.flash[0] < L.isl[0] + L.isl[2] && L.flash[1] < L.isl[1] + L.isl[3] ? base : 0), fr = m.brand === "Apple" ? 0.27 : 0.21;
  face(L.flash[0], L.flash[1], fr, k.flash, fz - 0.006); face(L.flash[0], L.flash[1], fr, k.shine, fz - 0.01);
  if (L.lidar) { face(L.lidar[0], L.lidar[1], 0.27, k.glass, z - base - 0.006); }
}

const button = (g: Group, k: Kit, x: number, y: number, len: number, d: number) => {
  const b = new Mesh(new ExtrudeGeometry(rect(-0.13 * Math.min(1, d / 0.7), -len / 2, 0.13 * Math.min(1, d / 0.7), len / 2, 0.12), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), k.frame);
  b.rotation.y = (Math.sign(x) * Math.PI) / 2; b.position.set(x, y, 0); g.add(b);
  const gap = new Mesh(new ShapeGeometry(rect(-0.16 * Math.min(1, d / 0.7), -len / 2 - 0.03, 0.16 * Math.min(1, d / 0.7), len / 2 + 0.03, 0.15), 8), k.line); gap.rotation.y = b.rotation.y; gap.position.set(x + Math.sign(x) * 0.012, y, 0); g.add(gap);
};
const onScreen = (g: Group, k: Kit, z: number, x: number, y: number, w: number, h: number, r: number | number[]) => { const c = new Mesh(new ShapeGeometry(rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, r), 12), k.black); c.position.z = z; g.add(c); };

export type Phone = { group: Group; w: number; h: number; d: number; foldTo: (a: number) => void; free: () => void; model: Model; ui: (a: number) => void };
export function buildPhone(m: Model, hex: string): Phone {
  const k = kit(m, hex), outer = new Group(), inner = new Group(), group = inner, w = m.w * U, h = m.h * U, d = m.d * U, r = m.r * U;
  outer.add(inner);
  let foldTo = (_: number) => {};
  if (!m.fold) {
    const box: Box = { x0: -w / 2, y0: -h / 2, x1: w / 2, y1: h / 2, r: [r, r, r, r] };
    const holes = openings(m, w / 2, h / 2), { mesh, edge } = slab(box, d, m.cam === "ip17p" ? 0.62 : m.round, k, holes); group.add(mesh);
    const e = edge + 0.005, face = inset(box, [e, e, e, e]), zf = d / 2 + 0.004;
    group.add(flatMesh(face, zf, k.glass));
    const b = Math.max(0.05, m.bezel * U - edge), chin = m.front === "tear" ? 0.62 : m.brand === "Samsung" && m.bezel > 2.9 ? 0.46 : 0;
    const scr = m.front === "home" ? { ...inset(face, [1.55, b, 1.55, b]), r: [0.001, 0.001, 0.001, 0.001] } : inset(face, [b, b, Math.max(b, chin - edge), b]);
    const s = flatMesh(scr, zf + 0.004, k.screen); cover(s.geometry, scr.x0, scr.y0, scr.x1, scr.y1); group.add(s);
    const ui = flatMesh(scr, zf + 0.006, k.ui); mapTo(ui.geometry, scr.x0, scr.y0, scr.x1, scr.y1); group.add(ui); group.add(flatMesh(face, zf + 0.011, k.shine));
    const z = zf + 0.007, top = scr.y1;
    if (m.front === "home") { const ring = new Mesh(new TorusGeometry(0.52, 0.035, 10, 48), k.metal); ring.position.set(0, -h / 2 + 0.95, zf); group.add(ring); onScreen(group, k, z, 0, h / 2 - 0.85, 1.1, 0.12, 0.06); }
    if (m.front === "notch") onScreen(group, k, z, 0, top - 0.24, 3.5, 0.6, [0.24, 0.24, 0.01, 0.01]);
    if (m.front === "notch2") onScreen(group, k, z, 0, top - 0.24, 2.6, 0.62, [0.24, 0.24, 0.01, 0.01]);
    if (m.front === "island") onScreen(group, k, z, 0, top - 0.62, m.cam === "ip17p" && m.year === 2026 ? 1.55 : 2.05, 0.6, 0.3);
    if (m.front === "hole") onScreen(group, k, z, 0, top - 0.42, 0.38, 0.38, 0.19);
    if (m.front === "tear") onScreen(group, k, z, 0, top - 0.24, 0.62, 0.62, [0.3, 0.3, 0.01, 0.01]);
    const zb = -d / 2 - 0.004;
    group.add(shaded(face, zb, k, holes));
    if (m.cam === "ip17p") { const p: Box = { x0: -w / 2 + 0.75, x1: w / 2 - 0.75, y0: -h / 2 + 0.85, y1: h / 2 - 4.75, r: [0.85, 0.85, 0.85, 0.85] }; const glass = flatMesh(p, zb - 0.004, k.panel, true); mapTo(glass.geometry, -w / 2, -h / 2, w / 2, h / 2); group.add(glass); }
    cameras(group, m, k, w / 2, h / 2, zb);
    const X = w / 2 - 0.01;
    button(group, k, X, h * 0.16, m.brand === "Apple" ? 1.7 : 1.1, d);
    if (m.brand === "Apple") { button(group, k, -X, h * 0.23, 1.05, d); button(group, k, -X, h * 0.14, 1.05, d); button(group, k, -X, h * 0.32, 0.5, d); if (m.year >= 2024 && !/SE|e$/.test(m.name)) button(group, k, X, -h * 0.12, 1.6, d); }
    else button(group, k, X, h * 0.28, 2.1, d);
    if (m.brand === "Apple" ? m.year >= 2020 && m.front !== "home" : m.round < 0.5) for (const y of [h / 2 - 1.55, -h / 2 + 1.55]) for (const x of [-1, 1]) { const a = new Mesh(new PlaneGeometry(d * (0.8 - 0.72 * (m.cam === "ip17p" ? 0.62 : m.round)), 0.06), k.line); a.rotation.y = (x * Math.PI) / 2; a.position.set(x * (w / 2 + 0.002), y, 0); group.add(a); }
    port(group, k, 0, -h / 2, d);
  } else {
    const book = m.fold === "book", halves: Group[] = [], b = m.bezel * U;
    for (const s of [-1, 1] as const) {
      // s = 1 is the half that carries the cameras: the right one of a book, seen from the front, or the top one of a flip.
      const box: Box = book ? { x0: s < 0 ? -w / 2 : 0.02, x1: s < 0 ? -0.02 : w / 2, y0: -h / 2, y1: h / 2, r: s < 0 ? [r, 0.06, 0.06, r] : [0.06, r, r, 0.06] }
        : { x0: -w / 2, x1: w / 2, y0: s < 0 ? -h / 2 : 0.02, y1: s < 0 ? -0.02 : h / 2, r: s < 0 ? [r, r, 0.06, 0.06] : [0.06, 0.06, r, r] };
      const pivot = new Group(), g = new Group(); pivot.position.z = d / 2; g.position.z = -d / 2; pivot.add(g); group.add(pivot); halves.push(pivot);
      const holes = s > 0 ? openings(m, w / 2, h / 2) : [], { mesh, edge } = slab(box, d, m.round * 0.6, k, holes); g.add(mesh);
      const e = edge + 0.005, hinge = 0.0, sides = book ? (s < 0 ? [e, hinge, e, e] : [e, e, e, hinge]) : s < 0 ? [hinge, e, e, e] : [e, e, hinge, e], z = d / 2 + 0.004;
      const face = inset(box, sides); g.add(flatMesh(face, z, k.glass));
      const bb = Math.max(0.05, b - edge), f0: Box = { ...face, ...(book ? (s < 0 ? { x1: 0 } : { x0: 0 }) : s < 0 ? { y1: 0 } : { y0: 0 }) };
      const scr = inset(f0, sides.map((v) => (v === hinge ? 0 : bb))); scr.r = scr.r.map((v) => (v < 0.07 ? 0.001 : v));
      const q = flatMesh(scr, z + 0.004, k.screen); cover(q.geometry, -w / 2 + b, -h / 2 + b, w / 2 - b, h / 2 - b); g.add(q);
      const ui = flatMesh(scr, z + 0.006, k.ui); mapTo(ui.geometry, -w / 2 + b, -h / 2 + b, w / 2 - b, h / 2 - b); g.add(ui); g.add(flatMesh(face, z + 0.011, k.shine));
      if (book ? s > 0 : s > 0) onScreen(g, k, z + 0.008, book ? w / 4 : 0, h / 2 - b - 0.35, 0.36, 0.36, 0.18);
      const zb = -d / 2 - 0.004, all = [e, e, e, e], rear = inset(box, all);
      if (s > 0) {
        g.add(book || m.cam === "flip3" ? shaded(rear, zb, k, holes) : flatMesh(rear, zb, k.glass, true, holes));
        if (!book && m.cam === "flip5") { const c = inset(rear, [0.12, 0.12, 0.12, 0.12]), p = flatMesh(c, zb - 0.004, k.coverScreen, true, holes); cover(p.geometry, c.x0, c.y0, c.x1, c.y1, true); g.add(p); g.add(flatMesh(c, zb - 0.006, k.shine, true, holes)); }
        if (m.cam === "flip3") { const wide = m.cover! > 1.5 ? 4.6 : 2.6, c: Box = { x0: w / 2 - 1.9 - wide, x1: w / 2 - 1.9, y0: h / 2 - 2.85, y1: h / 2 - 0.55, r: [0.35, 0.35, 0.35, 0.35] }; g.add(flatMesh(c, zb - 0.004, k.glass, true)); }
        cameras(g, m, k, w / 2, h / 2, zb);
      } else {
        g.add(book ? flatMesh(rear, zb, k.glass, true) : shaded(rear, zb, k));
        if (book) {
          const c = inset(rear, [0.12, 0.12, 0.12, 0.12]), p = flatMesh(c, zb - 0.004, k.coverScreen, true); cover(p.geometry, c.x0, c.y0, c.x1, c.y1, true); g.add(p); g.add(flatMesh(c, zb - 0.012, k.shine, true));
          const hole = new Mesh(new CircleGeometry(0.19, 28), k.black); hole.rotation.y = Math.PI; hole.position.set(-w / 4, h / 2 - 0.75, zb - 0.009); g.add(hole);
        }
      }
      if (s > 0) { button(g, k, w / 2 - 0.01, h * (book ? 0.1 : 0.2), 1.1, d); button(g, k, w / 2 - 0.01, h * (book ? 0.24 : 0.33), 1.7, d); }
      else if (!book) port(g, k, 0, -h / 2, d);
    }
    const spine = new Mesh(new CylinderGeometry(d * 0.42, d * 0.42, (book ? h : w) - r * 0.8, 24), k.frame); if (!book) spine.rotation.z = Math.PI / 2; spine.position.z = -d * 0.07; group.add(spine);
    foldTo = (a) => { for (const [i, p] of halves.entries()) { const s = i ? 1 : -1; if (book) p.rotation.y = -s * a; else p.rotation.x = s * a; } spine.position.z = -d * 0.07 - Math.sin(a) * d * 0.1; inner.position.z = -Math.sin(a) * (book ? w : h) * 0.25; };
  }
  return {
    group: outer, w, h, d, foldTo, model: m, ui: (a) => { k.ui.opacity = a; k.ui.visible = a > 0.01; },
    free: () => { group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); for (const x of Object.values(k).flat()) { const map = (x as MeshBasicMaterial).map; if (map && (x === k.screen || x === k.ui)) map.dispose(); x.dispose(); } },
  };
}
function port(g: Group, k: Kit, x: number, y: number, d: number) {
  const p = new Mesh(new ShapeGeometry(rect(-0.45, -0.13, 0.45, 0.13, 0.13), 10), k.black); p.rotation.x = Math.PI / 2; p.position.set(x, y - 0.002, 0); g.add(p);
  if (d > 0.5) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const c = new Mesh(new CircleGeometry(0.06, 14), k.black); c.rotation.x = Math.PI / 2; c.position.set(x + s * (1.05 + i * 0.24), y - 0.002, 0); g.add(c); }
}

/** A dark studio with softboxes that fade towards their edges: it exists only as reflections on the glass and metal. */
function studio(r: WebGLRenderer) {
  const s = new Scene(); s.background = new Color("#050506");
  const [c, g] = canvasOf(128, 128), d = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const e = (v: number) => { const q = Math.min(v, 127 - v) / 26; return q >= 1 ? 1 : q * q * (3 - 2 * q); }, v = 255 * e(x) * e(y) * (0.62 + 0.38 * (1 - y / 127)), i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  const soft = textureOf(c);
  const light = (x: number, y: number, z: number, w: number, h: number, v: number, tint = "#ffffff") => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: soft, color: new Color(tint).multiplyScalar(v), side: DoubleSide, blending: AdditiveBlending, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  light(0, 10, 1, 16, 8, 8); light(-10, 2, 3, 4, 17, 11, "#eef4ff"); light(10, 1, 2, 3, 17, 10, "#fff6ec"); light(5, 6, 9, 8, 7, 2.6); light(-7, -3, 9, 5, 12, 0.7, "#dfe8ff"); light(3, 5, 12, 7, 13, 1.5); light(1.6, 0, 13, 4, 22, 1.7);
  light(-8, 3, -7, 5, 15, 6, "#eef4ff"); light(8, 4, -8, 6, 14, 7); light(0, -10, 0, 16, 6, 0.7);
  const p = new PMREMGenerator(r), t = p.fromScene(s, 0.012, 0.1, 100, { size: 512 }).texture; p.dispose(); soft.dispose();
  s.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } });
  return t;
}

export type Stage = {
  show: (m: Model, hex: string, turn?: boolean) => void; look: (v: View) => void; drag: (dx: number, dy: number) => void; spin: (on: boolean) => void;
  visible: (on: boolean) => void; size: () => void; still: (v: View, extra?: Partial<Pose>) => void; free: () => void;
};
export function createStage(canvas: HTMLCanvasElement, { still = false, onManual }: { still?: boolean; onManual?: () => void } = {}): Stage {
  const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: still });
  r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 1.05;
  const scene = new Scene(); scene.environment = studio(r); scene.environmentIntensity = 0.95;
  const cam = new PerspectiveCamera(20, 1, 1, 200), key = new PointLight("#ffffff", 1100), rear = new PointLight("#e6edff", 170); key.position.set(-6, 15, 5.5); rear.position.set(-14, -7, 6); scene.add(key, rear, new AmbientLight("#ffffff", 0.1));
  const root = new Group(); scene.add(root);
  let phone: Phone | undefined, view: View = "front", W = 1, H = 1, frame = 0, seen = true, turning = false, last = 0;
  const now: Pose & { s: number } = { ...POSE[view], s: 1 }, aim: Pose = { ...POSE[view] };
  const need = () => {
    if (!phone) return 1;
    const tan = Math.tan((cam.fov * Math.PI) / 360) * cam.position.z * 2, vh = tan, vw = tan * cam.aspect, lying = Math.abs(Math.sin(aim.roll));
    const full = Math.cos(aim.fold), pw = phone.model.fold === "book" ? phone.w * full + phone.d : phone.w, ph = phone.model.fold === "flip" ? phone.h * full + phone.d : phone.h;
    const w = pw * (1 - lying) + ph * lying, h = ph * (1 - lying) + pw * lying;
    // A phone always turns inside the same frame, so models keep their true sizes against each other.
    const tall = Math.max(ph, 16.4 * (phone.model.fold ? full || 0.6 : 1));
    return lying ? Math.min((vw * 0.92) / Math.max(w, 16.4), (vh * 0.86) / h) : Math.min((vh * (still ? 0.88 : 0.8)) / tall, (vw * 0.86) / Math.max(w, phone.model.fold ? w : 8));
  };
  const apply = () => {
    if (phone) { phone.foldTo(phone.model.fold ? now.fold : 0); phone.ui(Math.max(0, 1 - now.roll * 2.2)); }
    root.rotation.set(0, 0, 0); root.rotation.order = "XYZ";
    root.rotation.x = now.pitch; root.rotation.y = 0; root.scale.setScalar(now.s);
    if (phone) { phone.group.rotation.order = "ZYX"; phone.group.rotation.set(0, now.yaw, now.roll); if (now.roll > 0.01) { phone.group.rotation.order = "XZY"; phone.group.rotation.set(now.yaw * (now.roll / (Math.PI / 2)), now.yaw * (1 - now.roll / (Math.PI / 2)), now.roll); } }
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
