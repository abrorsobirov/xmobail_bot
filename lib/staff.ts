import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { HttpError } from "./http-error";
import type { TgUser } from "./telegram";

/** Admins manage everything; cashiers only see applications and record payments. */
export type Role = "admin" | "cashier";
const HOURS = 12;

/** The shop's owner: always an admin, and the only one who can set or reset the panel passwords from the bot. */
export async function ownerIds(): Promise<number[]> {
  const sql = await db();
  const rows = await sql`select tg_id::text from owners`;
  return [...new Set([...(process.env.ADMIN_IDS ?? "").split(",").map((s) => Number(s.trim())).filter(Boolean), ...rows.map((r) => Number(r.tg_id))])];
}
/** Makes the first person to open the bot with the secret link its owner. Once there is an owner the link does nothing. */
export async function claimOwner(id: number, code: string) {
  const want = process.env.OWNER_CODE;
  const h = (s: string) => createHash("sha256").update(s).digest();
  if (!want || !timingSafeEqual(h(code), h(want)) || (await ownerIds()).length) return false;
  const sql = await db();
  return (await sql`insert into owners (tg_id) select ${id} where not exists (select 1 from owners) returning tg_id`).length > 0;
}

const digest = (password: string, salt: string) => scryptSync(password, salt, 32);

/** Being on staff means getting bot messages and using their buttons. The panel itself also needs a recent password. */
export async function staffOf(id: number): Promise<{ role: Role; unlocked: boolean } | null> {
  const sql = await db();
  const [s] = await sql`select role, until > now() as unlocked from staff where tg_id = ${id}`;
  if (s) return { role: s.role, unlocked: s.unlocked };
  return (await ownerIds()).includes(id) ? { role: "admin", unlocked: false } : null;
}
export async function staffIds(role?: Role): Promise<number[]> {
  const sql = await db();
  const rows = await sql`select tg_id::text from staff ${role ? sql`where role = ${role}` : sql``}`;
  return [...new Set([...(await ownerIds()), ...rows.map((r) => Number(r.tg_id))])];
}
export async function needsSetup() {
  const sql = await db();
  return (await sql`select 1 from panel_auth where role = 'admin'`).length === 0;
}

async function enter(user: TgUser, role: Role) {
  const sql = await db();
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || String(user.id);
  await sql`insert into staff (tg_id, role, name, until) values (${user.id}, ${role}, ${name}, now() + make_interval(hours => ${HOURS}::int))
    on conflict (tg_id) do update set role = excluded.role, name = excluded.name, until = excluded.until`;
}

export async function login(user: TgUser, password: string): Promise<Role> {
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from login_fails where tg_id = ${user.id} and at > now() - interval '15 minutes'`;
  if (n >= 5) throw new HttpError(429, "too_many");
  const rows = await sql`select role, hash, salt from panel_auth order by role`;
  const hit = rows.find((r) => timingSafeEqual(Buffer.from(r.hash, "hex"), digest(password, r.salt)));
  if (!hit) {
    await sql`insert into login_fails (tg_id) values (${user.id})`;
    throw new HttpError(403, "password");
  }
  await sql`delete from login_fails where tg_id = ${user.id}`;
  await enter(user, hit.role);
  return hit.role;
}

/** Locks the panel until the next password. A cashier still gets the bot's messages; the owner stops being a cashier if they signed in as one. */
export async function logout(id: number) {
  const sql = await db();
  if ((await ownerIds()).includes(id)) await sql`delete from staff where tg_id = ${id}`;
  else await sql`update staff set until = now() where tg_id = ${id}`;
}

/** Changing a password signs out everyone who used the old one, except the person changing it. */
export async function setPasswords(user: TgUser, next: Partial<Record<Role, string>>) {
  const sql = await db();
  const list = (["admin", "cashier"] as const).filter((r) => next[r]);
  if (!list.length || list.some((r) => next[r]!.length < 6 || next[r]!.length > 100)) throw new HttpError(400, "short");
  if (next.admin && next.admin === next.cashier) throw new HttpError(400, "same");
  for (const role of list) {
    const [other] = await sql`select hash, salt from panel_auth where role <> ${role}`;
    if (list.length === 1 && other && timingSafeEqual(Buffer.from(other.hash, "hex"), digest(next[role]!, other.salt))) throw new HttpError(400, "same");
  }
  await sql.begin(async (tx) => {
    for (const role of list) {
      const salt = randomBytes(16).toString("hex"), hash = digest(next[role]!, salt).toString("hex");
      await tx`insert into panel_auth (role, hash, salt) values (${role}, ${hash}, ${salt}) on conflict (role) do update set hash = excluded.hash, salt = excluded.salt`;
      await tx`delete from staff where role = ${role} and tg_id <> ${user.id}`;
    }
  });
  await enter(user, "admin");
}

/** The owner's way back in after forgetting a password. */
export async function resetPasswords() {
  const sql = await db();
  await sql.begin(async (tx) => { await tx`delete from panel_auth`; await tx`delete from staff`; await tx`delete from login_fails`; });
}
