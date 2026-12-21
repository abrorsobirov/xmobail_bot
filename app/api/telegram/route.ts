import { act, buttons } from "@/lib/flow";
import type { Action, PayMethod } from "@/lib/shared";
import { reportText } from "@/lib/report";
import { claimOwner, ownerIds, resetPasswords, staffOf } from "@/lib/staff";
import { tg } from "@/lib/telegram";

export const maxDuration = 60;

const site = (host: string) => `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? host}`;

type Buttons = { reply_markup: { inline_keyboard: { text: string; web_app: { url: string } }[][] } };

/** Every private message gets an answer, so nobody is left wondering whether the bot works. */
async function onMessage(text: string, from: number, chat: number, host: string) {
  const say = (body: string, extra: Partial<Buttons> = {}) => tg("sendMessage", { chat_id: chat, text: body, parse_mode: "HTML", ...extra });
  const shop = [{ text: "🛍 Do'konni ochish", web_app: { url: site(host) } }], manage = [{ text: "🔐 Boshqaruvni ochish", web_app: { url: `${site(host)}/?panel=1` } }];
  const keys = (...rows: Buttons["reply_markup"]["inline_keyboard"]): Buttons => ({ reply_markup: { inline_keyboard: rows } });
  const [first = "", arg = ""] = text.trim().split(/\s+/);
  const word = first.split("@")[0].toLowerCase();
  // "admin" and "hisobot" work without the slash too; "parol" does not, because it resets the passwords.
  const cmd = word.startsWith("/") ? word : ["admin", "hisobot"].includes(word) ? `/${word}` : "";
  // Only what happened is logged, never the text: people sometimes type passwords into the chat.
  const note = (what: string) => console.info("bot:", cmd || "text", what);

  // The code also works when it is pasted as a plain message.
  if ((cmd === "/start" && arg) || !cmd) {
    if (await claimOwner(from, arg || first)) {
      note("owner claimed");
      return say("✅ Siz do'kon egasi sifatida belgilandingiz. Buyurtma, ariza va kunlik hisobotlar shu yerga keladi.\n\nEndi pastdagi tugmani bosib, admin va kassir uchun parol qo'ying:", keys(manage));
    }
  }
  const staff = await staffOf(from);
  if (cmd === "/hisobot" && staff?.role === "admin") return say(await reportText());
  if (cmd === "/parol" && (await ownerIds()).includes(from)) {
    await resetPasswords();
    return say("Eski parollar bekor qilindi. Tugmani bosib, yangi admin va kassir parolini qo'ying.", keys(manage));
  }
  if (staff) {
    note("staff");
    return say(`${cmd ? "" : "Parolni bu yerga yozmang, uni Boshqaruv ichida kiriting.\n\n"}Do'kon yoki boshqaruvni ochish uchun tugmani bosing.${staff.role === "admin" ? "\n/hisobot: bugungi hisobot" : ""}`, keys(manage, shop));
  }
  if (cmd === "/admin") {
    const owned = (await ownerIds()).length > 0;
    note(owned ? "login" : "no owner yet");
    return owned ? say("Boshqaruv bo'limiga kirish uchun tugmani bosib, parolni kiriting.", keys(manage))
      : say("Do'kon egasi hali belgilanmagan. Avval sizga yuborilgan egalik havolasini oching va Start ni bosing.");
  }
  note("customer");
  return say("Assalomu alaykum! xmobail do'koniga xush kelibsiz.\nTelefon va aksessuarlarni naqd yoki 3 oyga muddatli to'lov bilan oling.\n\nДобро пожаловать в xmobail! Телефоны и аксессуары: наличными или в рассрочку на 3 месяца.", keys(shop));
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
    else if (m?.chat?.type === "private" && m.from) await onMessage(typeof m.text === "string" ? m.text : "", m.from.id, m.chat.id, new URL(req.url).host);
  } catch (e) { console.error((e as Error).message); }
  return new Response("ok");
}
