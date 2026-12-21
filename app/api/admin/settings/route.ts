import { db } from "@/lib/db";
import { handler, need } from "@/lib/http";
export const PUT = handler(async (req) => {
  const b = await req.json();
  need(["₽", "so'm", "$"].includes(b.currency));
  const data = { currency: b.currency as string, phone: String(b.phone ?? "").trim().slice(0, 40), pickup_address: String(b.pickup_address ?? "").trim().slice(0, 300), delivery: !!b.delivery };
  const sql = await db();
  await sql`update settings set data = ${sql.json(data)} where id = 1`;
  return data;
}, { admin: true });
