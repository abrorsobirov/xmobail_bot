import { createHmac, timingSafeEqual } from "node:crypto";

export type TgUser = { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string };

const MAX_AGE = 24 * 3600;

export function verifyInitData(raw: string, token: string, now = Date.now() / 1000): TgUser | null {
  const p = new URLSearchParams(raw);
  const hash = p.get("hash") ?? "";
  p.delete("hash");
  const check = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const want = createHmac("sha256", secret).update(check).digest();
  const got = Buffer.from(hash, "hex");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  if (now - Number(p.get("auth_date")) > MAX_AGE) return null;
  try { const u = JSON.parse(p.get("user") ?? "null"); return typeof u?.id === "number" ? u : null; } catch { return null; }
}

/** The shop's owner: always an admin, and the only one who can set or reset the panel passwords from the bot. */
export const ownerIds = () => (process.env.ADMIN_IDS ?? "").split(",").map((s) => Number(s.trim())).filter(Boolean);

export function userFrom(req: Request): TgUser | null {
  const raw = req.headers.get("x-init-data") ?? "";
  if (raw && process.env.BOT_TOKEN) return verifyInitData(raw, process.env.BOT_TOKEN);
  // Local development only: `next build` output always runs with NODE_ENV=production.
  if (process.env.NODE_ENV === "development" && process.env.DEV_USER_ID)
    return { id: Number(process.env.DEV_USER_ID), first_name: "Test" };
  return null;
}

export async function tg(method: string, body: Record<string, unknown> | FormData) {
  const base = process.env.TELEGRAM_API ?? "https://api.telegram.org";
  const form = body instanceof FormData;
  const r = await fetch(`${base}/bot${process.env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: form ? undefined : { "content-type": "application/json" },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const j = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description}`);
  return j.result;
}

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
