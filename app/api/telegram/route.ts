import { act, buttons, denyClaim, linkCustomer, payMonth } from "@/lib/flow";
import type { Action, PayMethod } from "@/lib/shared";
import { reportText } from "@/lib/report";
import { claimOwner, ownerIds, resetPasswords, staffOf } from "@/lib/staff";
import { saveLang } from "@/lib/db";
import { site, tg, type TgUser } from "@/lib/telegram";

export const maxDuration = 60;

type Buttons = { reply_markup: { inline_keyboard: { text: string; web_app: { url: string } }[][] } };

/** Every private message gets an answer, so nobody is left wondering whether the bot works. */
async function onMessage(text: string, user: TgUser, chat: number, host: string) {
  const from = user.id;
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
  if (cmd === "/start" && arg.startsWith("d")) {
    // Staff often open the link themselves to look at it, which must not use it up.
    if (staff) return say("Bu havola mijoz uchun. Uni mijozning o'zi o'z telefonida ochishi kerak.", keys(manage));
    const r = await linkCustomer(from, [user.first_name, user.last_name].filter(Boolean).join(" "), user.username ?? "", arg);
    if (r) note(r.ok ? "customer linked" : "bad customer link");
    if (r?.ok) await saveLang(from, user.language_code === "ru" ? "ru" : "uz", false);
    if (r?.ok) return say(`✅ №${r.id} muddatli to'lovingiz ulandi. To'lov kuniga 5 kun qolganda bot sizga eslatadi.\n\n✅ Рассрочка №${r.id} подключена. Бот напомнит за 5 дней до платежа.\n\n${r.list}`,
      keys([{ text: "📒 To'lovlarim / Мои платежи", web_app: { url: `${site(host)}/?pay=${r.id}` } }]));
    if (r) return say("Bu havola eskirgan yoki undan foydalanilgan. Do'kon xodimidan yangisini so'rang.\n\nЭта ссылка уже использована. Обратитесь к сотруднику магазина.", keys(shop));
  }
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
  const m = /^(approve|reject|down|deliver):(\d{1,9})(?::(cash|card|sbp))?$/.exec(q.data ?? "");
  const month = /^(month|nopay):(\d{1,9}):(\d{1,2})$/.exec(q.data ?? "");
  if (month) {
    const [id, n, paid] = [Number(month[2]), Number(month[3]), month[1] === "month"];
    const r = paid ? await payMonth(id, n, "sbp") : await denyClaim(id, n);
    await answer(!r.changed ? "Bu to'lov bo'yicha allaqachon javob berilgan" : r.notified ? "Bajarildi, mijozga xabar yuborildi" : "Bajarildi. Mijozga xabar bormadi, qo'ng'iroq qiling");
    if (q.message) {
      const edit = { chat_id: q.message.chat.id, message_id: q.message.message_id };
      const body = q.message.text ?? q.message.caption, field = q.message.text ? "text" : "caption";
      await (r.changed && body ? tg(q.message.text ? "editMessageText" : "editMessageCaption", { ...edit, [field]: `${body}\n\n${paid ? "✅ Pul keldi, to'lov yozildi" : "❌ Pul kelmadi"}` }) : tg("editMessageReplyMarkup", edit)).catch(() => {});
    }
    return;
  }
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
    else if (m?.chat?.type === "private" && m.from) await onMessage(typeof m.text === "string" ? m.text : "", m.from, m.chat.id, new URL(req.url).host);
  } catch (e) { console.error((e as Error).message); }
  return new Response("ok");
}
