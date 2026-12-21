import { act, buttons } from "@/lib/flow";
import type { Action, PayMethod } from "@/lib/shared";
import { reportText } from "@/lib/report";
import { claimOwner, ownerIds, resetPasswords, staffOf } from "@/lib/staff";
import { tg } from "@/lib/telegram";

export const maxDuration = 60;

const site = (host: string) => `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? host}`;

async function onStart(chat: number, host: string) {
  const url = site(host);
  await tg("sendMessage", {
    chat_id: chat,
    text: "Assalomu alaykum! xmobail do'koniga xush kelibsiz.\nTelefon va aksessuarlarni naqd yoki 3 oyga muddatli to'lov bilan oling.\n\nДобро пожаловать в xmobail! Телефоны и аксессуары: наличными или в рассрочку на 3 месяца.",
    reply_markup: { inline_keyboard: [[{ text: "🛍 Do'konni ochish", web_app: { url } }]] },
  });
}

/** /admin opens the panel's password page, /hisobot sends today's report, /parol lets the owner set new passwords. */
async function onCommand(cmd: string, arg: string, from: number, chat: number, host: string) {
  const say = (text: string, extra = {}) => tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", ...extra });
  const panel = { reply_markup: { inline_keyboard: [[{ text: "🔐 Boshqaruvni ochish", web_app: { url: `${site(host)}/?panel=1` } }]] } };
  if (cmd === "/start" && arg && (await claimOwner(from, arg)))
    return say("✅ Siz do'kon egasi sifatida belgilandingiz. Buyurtma, ariza va kunlik hisobotlar shu yerga keladi.\n\nEndi admin va kassir uchun parol qo'ying:", panel);
  if (cmd === "/start") return onStart(chat, host);
  if (cmd === "/admin") return say("Boshqaruv bo'limiga kirish uchun parol kerak.", panel);
  if (cmd === "/hisobot" && (await staffOf(from))?.role === "admin") return say(await reportText());
  if (cmd === "/parol" && (await ownerIds()).includes(from)) {
    await resetPasswords();
    return say("Eski parollar bekor qilindi. /admin orqali yangi admin va kassir parolini qo'ying.");
  }
}

async function onButton(q: any) {
  const answer = (text: string) => tg("answerCallbackQuery", { callback_query_id: q.id, text });
  if (!(await staffOf(q.from.id))) return answer("Bu tugma faqat do'kon xodimlari uchun");
  const m = /^(approve|reject|down|deliver):(\d{1,9})(?::(cash|card))?$/.exec(q.data ?? "");
  if (!m) return answer("Noma'lum tugma");
  const id = Number(m[2]);
  const r = await act(id, m[1] as Action, m[3] as PayMethod | undefined);
  await answer(!r.status ? "Bu buyurtma topilmadi" : !r.changed ? "Bu bosqich allaqachon bajarilgan" : r.notified ? "Bajarildi, mijozga xabar yuborildi" : "Bajarildi. Mijozga xabar bormadi, qo'ng'iroq qiling");
  if (r.status && r.pay && q.message)
    // Telegram rejects an edit that changes nothing, which is harmless here.
    await tg("editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: buttons(id, r.status, r.pay) }).catch(() => {});
}

export async function POST(req: Request) {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret || req.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response(null, { status: 401 });
  const u = await req.json().catch(() => null);
  try {
    const m = u?.message;
    if (u?.callback_query) await onButton(u.callback_query);
    else if (m?.chat?.type === "private" && typeof m.text === "string" && m.text.startsWith("/")) await onCommand(m.text.split(/[\s@]/)[0], m.text.split(/\s+/)[1] ?? "", m.from.id, m.chat.id, new URL(req.url).host);
  } catch (e) { console.error((e as Error).message); }
  return new Response("ok");
}
