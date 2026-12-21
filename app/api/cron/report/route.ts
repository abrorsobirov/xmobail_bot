import { reportText } from "@/lib/report";
import { staffIds } from "@/lib/staff";
import { tg } from "@/lib/telegram";
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response(null, { status: 401 });
  const text = await reportText();
  const sent = await Promise.allSettled((await staffIds("admin")).map((chat_id) => tg("sendMessage", { chat_id, text, parse_mode: "HTML" })));
  for (const s of sent) if (s.status === "rejected") console.error(String(s.reason?.message ?? s.reason));
  return Response.json({ sent: sent.filter((s) => s.status === "fulfilled").length });
}
