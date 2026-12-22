import { db } from "@/lib/db";
/** Counts only, for finding out from outside whether the owner and the passwords are set. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response(null, { status: 401 });
  const sql = await db();
  const [row] = await sql`select (select count(*)::int from owners) as owners, (select count(*)::int from panel_auth) as passwords,
    (select count(*)::int from staff) as staff, (select count(*)::int from location_refusals) as location_refusals,
    (select count(*)::int from orders) as orders, (select count(*)::int from units) as units,
    (select coalesce(data->>'sbp_phone', '') <> '' from settings where id = 1) as sbp`;
  return Response.json(row);
}
