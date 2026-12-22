import { db } from "@/lib/db";
import { announceDebt, linkFor, writePayments } from "@/lib/flow";
import { handler, HttpError, need } from "@/lib/http";
import { syncProduct } from "@/lib/stock";
import { split, validPayDay, validPhone } from "@/lib/shared";

/** Phones in stock whose IMEI ends with these four digits. Cashiers may look one up, but not list the whole stock. */
export const GET = handler(async (req) => {
  const last = new URL(req.url).searchParams.get("last") ?? "";
  need(/^\d{4}$/.test(last));
  const sql = await db();
  return sql`select id, imei, brand, model, note, color, origin, added_at, condition, price_cash, price_installment from units where sold_at is null and right(imei, 4) = ${last} order by id desc limit 50`;
}, { staff: true });

const amount = (v: unknown, min: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= 2_000_000_000;

export const POST = handler(async (req) => {
  const b = await req.json();
  need(Number.isInteger(b.unit_id) && amount(b.price, 1) && ["cash", "card"].includes(b.method));
  const sql = await db();
  if (b.kind === "sold") {
    const r = await sql`update units set sold_at = now(), sale_price = ${b.price}, sale_method = ${b.method} where id = ${b.unit_id} and sold_at is null returning product_id`;
    if (!r.length) throw new HttpError(409, "not_in_stock");
    await syncProduct(sql, r[0].product_id);
    return { ok: true };
  }
  need(b.kind === "installment" && typeof b.request_id === "string" && /^[\w-]{8,64}$/.test(b.request_id));
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 120) : "";
  need(name && typeof b.phone === "string" && validPhone(b.phone), "fields");
  need(Number.isInteger(b.months) && b.months >= 1 && b.months <= 24 && amount(b.down, 0) && b.down < b.price && validPayDay(b.pay_day));

  const [dup] = await sql`select id from orders where request_id = ${b.request_id}`;
  if (dup) return { id: dup.id, link: linkFor(dup.id) };
  const id = await sql.begin(async (tx) => {
    const [u] = await tx`update units set sold_at = now() where id = ${b.unit_id} and sold_at is null returning brand, model, note, color, origin, product_id`;
    if (!u) return null;
    await syncProduct(tx, u.product_id);
    const items = [{ id: 0, name: [u.brand, u.model, u.note].filter(Boolean).join(" "), color: u.color, origin: u.origin, price: b.price, qty: 1 }];
    // tg_id 0: a customer who bought in the shop and is not known to the bot.
    const [o] = await tx`insert into orders (request_id, tg_id, pay_type, items, total, details, status, sold_at)
      values (${b.request_id}, 0, 'installment', ${tx.json(items)}, ${b.price}, ${tx.json({ first_name: name, phone: b.phone.trim().slice(0, 40), pay_day: String(b.pay_day), source: "shop" })}, 'active', now()) returning id`;
    await tx`update units set order_id = ${o.id} where id = ${b.unit_id}`;
    await writePayments(tx, o.id, b.down, split(b.price - b.down, b.months), b.method, b.pay_day);
    return o.id as number;
  });
  if (!id) throw new HttpError(409, "not_in_stock");
  await announceDebt(id);
  return { id, link: linkFor(id) };
}, { staff: true });
