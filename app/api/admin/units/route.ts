import { db } from "@/lib/db";
import { handler, HttpError, need } from "@/lib/http";
import { isColor, isOrigin, validImei, type Color, type Condition, type Origin } from "@/lib/shared";
import { staffOf } from "@/lib/staff";
import { productFor, syncProduct } from "@/lib/stock";
import { lookup } from "@/lib/tac";

const price = (v: unknown) => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 2_000_000_000;

export const GET = handler(async (req, { user }) => {
  const imei = new URL(req.url).searchParams.get("imei");
  const sql = await db();
  if (imei !== null) {
    need(validImei(imei), "imei");
    const known = await lookup(imei);
    if (!known) return {};
    // The price of the last new phone of this model is a good first guess.
    const [last] = await sql`select price_cash, price_installment from units where brand = ${known.brand} and model = ${known.model} and condition = 'new' and price_cash is not null order by id desc limit 1`;
    return { ...known, ...last };
  }
  // Cashiers add phones, but only the admin sees what is in stock.
  if ((await staffOf(user.id))?.role !== "admin") throw new HttpError(403, "forbidden");
  return sql`select id, imei, brand, model, note, color, origin, added_at, condition, price_cash, price_installment from units where sold_at is null order by id desc limit 2000`;
}, { staff: true });

export const POST = handler(async (req) => {
  const b = await req.json();
  need(validImei(b.imei), "imei");
  const text = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const brand = text(b.brand, 40), model = text(b.model, 80), note = text(b.note, 80);
  need(brand && model, "fields");
  need(isColor(b.color), "color");
  need(b.origin === "" || isOrigin(b.origin), "origin");
  need(["new", "used"].includes(b.condition) && price(b.price_cash) && price(b.price_installment), "price");
  need(Array.isArray(b.images) && b.images.length <= 6 && b.images.every(Number.isInteger));
  const sql = await db();
  const known = await lookup(b.imei);
  const u = await sql.begin(async (tx) => {
    const row = { brand, model, note, color: b.color as Color, origin: b.origin as Origin | "", condition: b.condition as Condition, price_cash: b.price_cash as number, price_installment: b.price_installment as number };
    const [added] = await tx`insert into units ${tx({ imei: b.imei as string, ...row })} on conflict (imei) do nothing returning id`;
    if (!added) return null;
    await tx`update units set product_id = ${await productFor(tx, { ...row, images: b.images, description: text(b.description, 2000) })} where id = ${added.id}`;
    return added;
  });
  if (!u) throw new HttpError(409, "exists");
  // Remember the owner's own naming, so the next phone of this model fills itself in.
  if (known?.brand !== brand || known?.model !== model)
    await sql`insert into tac_names (tac, brand, model) values (${b.imei.slice(0, 8)}, ${brand}, ${model}) on conflict (tac) do update set brand = excluded.brand, model = excluded.model`;
  return u;
}, { staff: true });

export const DELETE = handler(async (req) => {
  const id = Number(new URL(req.url).searchParams.get("id"));
  need(Number.isInteger(id) && id > 0);
  const sql = await db();
  const [u] = await sql`delete from units where id = ${id} and sold_at is null returning product_id`;
  if (u) await syncProduct(sql, u.product_id);
  return { ok: true };
}, { admin: true });
