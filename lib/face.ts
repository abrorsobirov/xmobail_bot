import type { FaceDetector } from "@mediapipe/tasks-vision";

let detector: Promise<FaceDetector> | undefined;
export function loadFaceDetector() {
  return (detector ??= (async () => {
    const { FaceDetector } = await import("@mediapipe/tasks-vision");
    return FaceDetector.createFromOptions(
      { wasmLoaderPath: "/face/vision_wasm_internal.js", wasmBinaryPath: "/face/vision_wasm_internal.wasm" },
      { baseOptions: { modelAssetPath: "/face/face.tflite", delegate: "CPU" }, runningMode: "VIDEO", minDetectionConfidence: 0.6 },
    );
  })().catch((e) => { detector = undefined; throw e; }));
}

export type Hint = "fLook" | "fOne" | "fCloser" | "fFar" | "fCenter" | "fDark" | "fBright" | "fBlur" | "fHold";
type Box = { originX: number; originY: number; width: number; height: number };

const SIZE = 128;
/** Mean brightness and focus (variance of the Laplacian) of the face at a fixed size, so distance does not skew it. */
export function measure(src: CanvasImageSource, b: Box, g: CanvasRenderingContext2D) {
  g.drawImage(src, b.originX, b.originY, b.width, b.height, 0, 0, SIZE, SIZE);
  const px = g.getImageData(0, 0, SIZE, SIZE).data;
  const y = new Float32Array(SIZE * SIZE);
  let light = 0;
  for (let i = 0; i < y.length; i++) light += y[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  light /= y.length;
  let sum = 0, sq = 0, n = 0;
  for (let r = 1; r < SIZE - 1; r++) for (let c = 1; c < SIZE - 1; c++) {
    const i = r * SIZE + c, l = 4 * y[i] - y[i - 1] - y[i + 1] - y[i - SIZE] - y[i + SIZE];
    sum += l; sq += l * l; n++;
  }
  // Contrast falls with brightness, so relate focus to it: a dim but sharp face still counts as sharp.
  return { light, focus: ((sq / n - (sum / n) ** 2) / Math.max(light, 40) ** 2) * 1e4 };
}
export const MIN_FOCUS = 60;

/** What to tell the person, given the faces found in a frame of w by h. "fHold" means the frame is good. */
export function judge(faces: Box[], w: number, h: number, m: (b: Box) => { light: number; focus: number }): { hint: Hint; focus: number } {
  const no = (hint: Hint) => ({ hint, focus: 0 });
  if (!faces.length) return no("fLook");
  if (faces.length > 1) return no("fOne");
  const b = faces[0], size = b.height / Math.min(w, h);
  if (size < 0.36) return no("fCloser");
  if (size > 0.85) return no("fFar");
  if (Math.abs((b.originX + b.width / 2) / w - 0.5) * (w / Math.min(w, h)) > 0.16 || Math.abs((b.originY + b.height / 2) / h - 0.5) * (h / Math.min(w, h)) > 0.24) return no("fCenter");
  const { light, focus } = m(b);
  if (light < 55) return no("fDark");
  if (light > 225) return no("fBright");
  return { hint: focus < MIN_FOCUS ? "fBlur" : "fHold", focus };
}
