import { db } from "@/lib/db";
import { handler, need } from "@/lib/http";
export const POST = handler(async (req) => {
  const type = req.headers.get("content-type") ?? "";
  need(["image/jpeg", "image/webp", "image/png"].includes(type));
  const data = Buffer.from(await req.arrayBuffer());
  need(data.length > 100 && data.length < 2_000_000);
  const sql = await db();
  return (await sql`insert into images (mime, data) values (${type}, ${data}) returning id`)[0];
}, { staff: true });
