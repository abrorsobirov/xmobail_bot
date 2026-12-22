import { db, getSettings } from "@/lib/db";
import { handler, need } from "@/lib/http";
import { validPhone } from "@/lib/shared";
export const GET = handler(() => getSettings(), { admin: true });
export const PUT = handler(async (req) => {
  const b = await req.json();
  need(["₽", "so'm", "$"].includes(b.currency));
  const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  const sbp = { sbp_phone: text(b.sbp_phone, 40), sbp_bank: text(b.sbp_bank, 60), sbp_name: text(b.sbp_name, 80) };
  need(!sbp.sbp_phone || (validPhone(sbp.sbp_phone) && sbp.sbp_bank && sbp.sbp_name), "sbp");
  const data = { currency: b.currency as string, phone: String(b.phone ?? "").trim().slice(0, 40), pickup_address: String(b.pickup_address ?? "").trim().slice(0, 300), delivery: !!b.delivery, ...sbp };
  const sql = await db();
  await sql`update settings set data = ${sql.json(data)} where id = 1`;
  return data;
}, { admin: true });
