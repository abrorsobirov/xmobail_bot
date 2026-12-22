import { db } from "@/lib/db";
import { act, denyClaim, linkFor, payMonth, SELECT_PAYMENTS } from "@/lib/flow";
import { syncProduct } from "@/lib/stock";
import { validImei } from "@/lib/shared";
import { handler, HttpError, need } from "@/lib/http";

export const GET = handler(async () => {
  const sql = await db();
  const rows = await sql`select id, tg_id = 0 as unlinked, pay_type, items, total, details, status, created_at, tg_name, tg_username, ${SELECT_PAYMENTS(sql)},
    array(select imei from units where order_id = orders.id) as imeis
    from orders order by (status = 'active') desc, id desc limit 500`;
  return rows.map(({ unlinked, ...o }) => ({ ...o, link: unlinked ? linkFor(o.id) : null }));
}, { staff: true });

export const PATCH = handler(async (req) => {
  const { id, action, method = "cash", n, imei } = await req.json();
  need(Number.isInteger(id) && ["cash", "card", "sbp"].includes(method));
  if (action === "month") { need(Number.isInteger(n) && n >= 0); return payMonth(id, n, method); }
  if (action === "nopay") { need(Number.isInteger(n) && n >= 0); return denyClaim(id, n); }
  if (action === "imei") {
    // Ties a phone from stock to an order that was handed over, so it leaves the stock count.
    need(validImei(imei), "imei");
    const sql = await db();
    const r = await sql`update units set sold_at = o.sold_at, order_id = o.id from orders o
      where o.id = ${id} and o.sold_at is not null and units.imei = ${imei} and units.sold_at is null returning units.product_id`;
    if (!r.length) throw new HttpError(404, "not_in_stock");
    await syncProduct(sql, r[0].product_id);
    return { changed: true };
  }
  need(["approve", "reject", "down", "deliver", "reopen"].includes(action));
  return act(id, action, method);
}, { staff: true });
