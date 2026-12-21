import { db } from "@/lib/db";
import { handler, HttpError, need } from "@/lib/http";
import { validImei } from "@/lib/shared";
import { lookup } from "@/lib/tac";

export const GET = handler(async (req) => {
  const imei = new URL(req.url).searchParams.get("imei");
  if (imei !== null) { need(validImei(imei), "imei"); return (await lookup(imei)) ?? {}; }
  const sql = await db();
  return sql`select id, imei, brand, model, note, added_at from units where sold_at is null order by id desc limit 2000`;
}, { admin: true });

export const POST = handler(async (req) => {
  const b = await req.json();
  need(validImei(b.imei), "imei");
  const text = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const brand = text(b.brand, 40), model = text(b.model, 80), note = text(b.note, 80);
  need(brand && model, "fields");
  const sql = await db();
  const known = await lookup(b.imei);
  const [u] = await sql`insert into units (imei, brand, model, note) values (${b.imei}, ${brand}, ${model}, ${note}) on conflict (imei) do nothing returning id`;
  if (!u) throw new HttpError(409, "exists");
  // Remember the owner's own naming, so the next phone of this model fills itself in.
  if (known?.brand !== brand || known?.model !== model)
    await sql`insert into tac_names (tac, brand, model) values (${b.imei.slice(0, 8)}, ${brand}, ${model}) on conflict (tac) do update set brand = excluded.brand, model = excluded.model`;
  return u;
}, { admin: true });

/** A sale made in the shop itself, without an order in the app. */
export const PATCH = handler(async (req) => {
  const { id, price, method } = await req.json();
  need(Number.isInteger(id) && Number.isInteger(price) && price > 0 && price <= 2_000_000_000 && ["cash", "card"].includes(method));
  const sql = await db();
  const r = await sql`update units set sold_at = now(), sale_price = ${price}, sale_method = ${method} where id = ${id} and sold_at is null returning id`;
  return { changed: !!r.length };
}, { admin: true });

export const DELETE = handler(async (req) => {
  const id = Number(new URL(req.url).searchParams.get("id"));
  need(Number.isInteger(id) && id > 0);
  const sql = await db();
  await sql`delete from units where id = ${id} and sold_at is null`;
  return { ok: true };
}, { admin: true });
