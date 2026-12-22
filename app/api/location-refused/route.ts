import { db } from "@/lib/db";
import { handler } from "@/lib/http";
import { validPhone } from "@/lib/shared";
import { staffIds } from "@/lib/staff";
import { esc, tg } from "@/lib/telegram";

/** Tells the admin that a customer refused to share their location, so no application was sent. At most once a day per customer. */
export const POST = handler(async (req, { user }) => {
  const b = await req.json();
  const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 120) : "");
  const sql = await db();
  const [fresh] = await sql`insert into location_refusals (tg_id) values (${user.id})
    on conflict (tg_id) do update set at = now() where location_refusals.at < now() - interval '1 day' returning tg_id`;
  if (!fresh) return { sent: false };
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ");
  const phone = text(b.phone);
  const message = [
    "📍 <b>Mijoz joylashuvga ruxsat bermadi</b>", "Muddatli to'lov arizasi qabul qilinmadi.", "",
    `👤 ${esc(text(b.name) || name || user.id)}`, ...(validPhone(phone) ? [`📞 ${esc(phone)}`] : []),
    `Telegram: <a href="tg://user?id=${user.id}">${esc(name || user.id)}</a>${user.username ? ` @${esc(user.username)}` : ""}`,
  ].join("\n");
  const sent = await Promise.allSettled((await staffIds("admin")).map((chat_id) => tg("sendMessage", { chat_id, text: message, parse_mode: "HTML" })));
  for (const s of sent) if (s.status === "rejected") console.error(String(s.reason?.message ?? s.reason));
  return { sent: true };
});
