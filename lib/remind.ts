import { db, getSettings } from "./db";
import { announceClaim, tell } from "./flow";
import { DAYS_BEFORE, itemName, money } from "./shared";
import { staffIds } from "./staff";
import { esc, site, tg } from "./telegram";

type Due = { id: number; tg_id: string; name: string; hi: string; items: { name: string; color?: string; origin?: string; qty: number }[]; lang: "uz" | "ru" | null; phone: string; left: number; first: number; amount: number; dates: string };

function message(r: Due, sum: string, sbp: boolean) {
  const what = r.items.map((i) => itemName(i, r.lang ?? "uz")).join(", ");
  if (r.lang === "ru") return [`Здравствуйте, ${r.hi}! Напоминание от магазина xmobail. ${
    r.left > 0 ? `До ежемесячного платежа за ${what} осталось дней: ${r.left}.` : r.left === 0 ? `Сегодня день платежа за ${what}.` : `Платёж за ${what} просрочен, дней: ${-r.left}.`
  } Сумма: ${sum}. Дата платежа: ${r.dates}.`, sbp ? "Оплатить по СБП" : "Мои платежи"];
  return [`Assalomu alaykum, ${r.hi}! xmobail do'konidan eslatma. ${
    r.left > 0 ? `${what} uchun oylik to'lovingizga ${r.left} kun qoldi.` : r.left === 0 ? `Bugun ${what} uchun to'lov kuni.` : `${what} uchun oylik to'lovingiz muddati ${-r.left} kun oldin o'tgan.`
  } Summa: ${sum}. To'lov sanasi: ${r.dates}.`, sbp ? "SBP orqali to'lash" : "To'lovlarim"];
}

/** Runs once a day. A second run on the same day sends nothing new. */
export async function remind(today: string) {
  const sql = await db();
  const { currency, sbp_phone } = await getSettings();
  const m = (n: number) => money(n, currency);
  // Everything a customer owes up to five days ahead becomes one message per order. Once the date has passed it goes
  // out every other day: Russian law (230-FZ, art. 7) allows four messages a week about an overdue debt.
  // A payment the customer has reported waits for staff instead.
  const due = await sql.begin(async (tx) => {
    const rows = await tx`select o.id, o.tg_id::text, concat_ws(' ', o.details->>'last_name', o.details->>'first_name') as name, o.details->>'first_name' as hi, o.items,
        (select lang from langs where langs.tg_id = o.tg_id) as lang, o.details->>'phone' as phone,
        min(p.n)::int as first, sum(p.amount)::float as amount, (min(p.due) - ${today}::date)::int as left, string_agg(to_char(p.due, 'DD.MM.YYYY'), ', ' order by p.n) as dates
      from orders o join payments p on p.order_id = o.id
      where o.status = 'active' and p.paid_at is null and p.due <= ${today}::date + ${DAYS_BEFORE}::int
        and (o.reminded_on is null or o.reminded_on < ${today}::date)
        and not exists (select 1 from payments c where c.order_id = o.id and c.claimed_at is not null and c.paid_at is null)
      group by o.id` as unknown as Due[];
    const now = rows.filter((r) => r.left >= 0 || r.left % 2 !== 0);
    if (now.length) await tx`update orders set reminded_on = ${today}::date where id in ${tx(now.map((r) => r.id))}`;
    return now;
  });

  const missed: Due[] = [];
  let sent = 0;
  // Telegram takes about 30 messages a second.
  for (let i = 0; i < due.length; i += 20) {
    await Promise.all(due.slice(i, i + 20).map(async (r) => {
      const [text, button] = message(r, m(r.amount), !!sbp_phone);
      const ok = await tell(r.tg_id, text, { inline_keyboard: [[{ text: button, web_app: { url: `${site()}/?pay=${r.id}` } }]] });
      if (ok) sent++; else missed.push(r);
    }));
    if (i + 20 < due.length) await new Promise((ok) => setTimeout(ok, 1000));
  }

  // Whoever the bot cannot write to has to be called: said once at the start, once on the day, and weekly after that.
  const call = missed.filter((r) => r.left === DAYS_BEFORE || r.left === 0 || (r.left < 0 && -r.left % 7 === 0) || (r.left < 0 && -r.left === 1));
  if (call.length) {
    const text = `📞 Bot bu mijozlarga yoza olmadi, qo'ng'iroq qiling:\n\n${call.slice(0, 40).map((r) => `${esc(r.name)}, ${esc(r.phone)}\n№${r.id}, ${m(r.amount)}, ${r.dates}`).join("\n\n")}\n\nBoshqaruv → Qarzlar ichida "Botga ulash" tugmasi bor: mijoz ulansa, bot unga o'zi yozadi.`;
    await Promise.all((await staffIds()).map((chat_id) => tg("sendMessage", { chat_id, text, parse_mode: "HTML" }).catch((e) => console.error((e as Error).message))));
  }

  // Reported payments nobody has answered since yesterday are shown to staff again.
  const waiting = await sql`select p.order_id, p.n from payments p join orders o on o.id = p.order_id
    where o.status = 'active' and p.paid_at is null and p.claimed_at < now() - interval '20 hours' order by p.claimed_at limit 20`;
  waiting.push(...await sql`select id as order_id, 0 as n from orders where status = 'confirmed' and down_claimed_at < now() - interval '20 hours' order by down_claimed_at limit 20`);
  for (const w of waiting) await announceClaim(w.order_id, w.n);
  return { due: due.length, sent, missed: missed.length, waiting: waiting.length };
}
