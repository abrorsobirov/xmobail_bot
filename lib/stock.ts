import type { Sql, TransactionSql } from "postgres";
import { BRANDS, OTHER, type Color, type Condition, type Origin } from "./shared";

type Tx = Sql | TransactionSql;
export type NewUnit = { brand: string; model: string; note: string; color: Color; origin: Origin | ""; condition: Condition; price_cash: number; price_installment: number; images: number[]; description: string };

/** The shop product a phone from stock is sold under: the one with the same name, colour and country, or a new one. */
export async function productFor(tx: Tx, u: NewUnit) {
  const brand = BRANDS.find((b) => b.toLowerCase() === u.brand.toLowerCase()) ?? OTHER;
  const model = u.model.toLowerCase().startsWith(u.brand.toLowerCase()) || brand === "Apple" ? u.model : `${u.brand} ${u.model}`;
  const name = [model, u.note].filter(Boolean).join(" ").slice(0, 120);
  const prices = { price_cash: u.price_cash, price_installment: u.price_installment };
  // New phones of one model, colour and country share a product, which takes the latest price. Used ones differ, so another price is another product.
  const [old] = await tx`select id from products where category = 'phones' and condition = ${u.condition} and brand = ${brand} and color = ${u.color} and origin = ${u.origin} and lower(name) = lower(${name})
    ${u.condition === "used" ? tx`and price_cash = ${u.price_cash} and price_installment = ${u.price_installment}` : tx``} order by id desc limit 1`;
  if (old) { await tx`update products set ${tx({ ...prices, in_stock: true, ...(u.description && { description: u.description }) })}, images = (images || ${u.images}::int[])[1:6] where id = ${old.id}`; return old.id as number; }
  const [p] = await tx`insert into products ${tx({ category: "phones", brand, condition: u.condition, color: u.color, origin: u.origin, name, ...prices, images: u.images, description: u.description })} returning id`;
  return p.id as number;
}

/** Takes a product off sale when its last phone leaves the stock. */
export async function syncProduct(tx: Tx, id: number | null) {
  if (id) await tx`update products set in_stock = exists (select 1 from units where product_id = ${id} and sold_at is null) where id = ${id}`;
}
