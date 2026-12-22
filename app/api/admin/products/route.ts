import { db } from "@/lib/db";
import { handler, need } from "@/lib/http";
import { BRANDS, CATEGORIES, isColor, isOrigin } from "@/lib/shared";

const price = (v: unknown) => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 2_000_000_000;

export const POST = handler(async (req) => {
  const b = await req.json();
  need(CATEGORIES.includes(b.category) && typeof b.name === "string" && b.name.trim());
  const phone = b.category === "phones";
  if (phone) need(BRANDS.includes(b.brand) && ["new", "used"].includes(b.condition) && (!b.color || isColor(b.color)) && (!b.origin || isOrigin(b.origin)));
  need(price(b.price_cash) && price(b.price_installment));
  need(Array.isArray(b.images) && b.images.length <= 6 && b.images.every(Number.isInteger));
  const sql = await db();
  const row = {
    category: b.category as string, brand: (phone ? b.brand : "") as string, condition: (phone ? b.condition : "new") as string, color: (phone && b.color ? b.color : "") as string, origin: (phone && b.origin ? b.origin : "") as string, name: b.name.trim().slice(0, 120), description: String(b.description ?? "").trim().slice(0, 2000),
    price_cash: b.price_cash as number, price_installment: b.price_installment as number,
    in_stock: b.in_stock !== false, is_sample: false, images: b.images as number[],
  };
  if (b.id) {
    need(Number.isInteger(b.id));
    const r = await sql`update products set ${sql(row)} where id = ${b.id} returning id`;
    need(r.length, "missing");
    // A phone sold from this product is named with its colour and country, so the stock follows.
    if (phone) await sql`update units set color = ${row.color}, origin = ${row.origin} where product_id = ${b.id} and sold_at is null`;
    return r[0];
  }
  return (await sql`insert into products ${sql(row)} returning id`)[0];
}, { staff: true });

/** Cashiers add and edit products; only the admin deletes them. */
export const DELETE = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  const sql = await db();
  if (q.get("samples")) { await sql`delete from products where is_sample`; return { ok: true }; }
  const id = Number(q.get("id"));
  need(Number.isInteger(id) && id > 0);
  await sql`with p as (delete from products where id = ${id} returning images)
    delete from images where id in (select unnest(images) from p)`;
  return { ok: true };
}, { admin: true });
