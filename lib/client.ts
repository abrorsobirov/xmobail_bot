export const wa = (): any => (typeof window === "undefined" ? undefined : (window as any).Telegram?.WebApp);

/** Telegram on a computer has no GPS and often no camera, so an installment application has to be made on a phone. */
export const onComputer = () => !!wa()?.initData && !["android", "android_x", "ios"].includes(wa()?.platform);

export class ApiError extends Error {}
export async function api<R = any>(path: string, init: RequestInit = {}): Promise<R> {
  let r: Response;
  try { r = await fetch(path, { ...init, headers: { "x-init-data": wa()?.initData ?? "", ...(init.headers as object) } }); }
  catch { throw new ApiError("net"); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(j?.error ?? "server");
  return j;
}
export const send = (path: string, method: string, body: unknown) =>
  api(path, { method, body: JSON.stringify(body), headers: { "content-type": "application/json" } });

export const buzz = (kind: "tap" | "ok" | "bad" = "tap") => {
  const h = wa()?.HapticFeedback;
  try { kind === "tap" ? h?.impactOccurred("light") : h?.notificationOccurred(kind === "ok" ? "success" : "error"); } catch {}
};

/** Re-encodes to a JPEG that fits the server's per-photo limit, so eight of them stay under the host's 4.5 MB request cap. */
export async function toJpeg(src: CanvasImageSource, w: number, h: number, max = 1600, mirror = false): Promise<Blob> {
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(src, 0, 0, c.width, c.height);
  for (const q of [0.85, 0.7, 0.5, 0.35]) {
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", q));
    if (b && (b.size < 520_000 || q === 0.35)) return b;
  }
  throw new Error("encode");
}

export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

const VIEW = new Map<string, unknown>();
export const store = {
  get<V>(k: string, d: V): V { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? d; } catch { return (VIEW.get(k) as V) ?? d; } },
  set(k: string, v: unknown) { VIEW.set(k, v); try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
