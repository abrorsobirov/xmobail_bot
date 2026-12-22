import type { Sql, TransactionSql } from "postgres";
import { db, getSettings } from "./db";
import { createHmac, timingSafeEqual } from "node:crypto";
import { BOT, dueDates, itemName, METHOD, money, plan, todayMoscow, type Action, type PayMethod, type PayType, type Status } from "./shared";
import { staffIds } from "./staff";
import { esc, site, tg } from "./telegram";

export const SELECT_PAYMENTS = (sql: Sql) => sql`coalesce((select json_agg(json_build_object('n', p.n, 'due', p.due, 'amount', p.amount,
  'paid_at', p.paid_at, 'method', p.method, 'claimed', p.claimed_at is not null and p.paid_at is null) order by p.n) from payments p where p.order_id = orders.id), '[]'::json) as payments,
  orders.status = 'confirmed' and orders.down_claimed_at is not null as down_claimed`;

const btn = (text: string, callback_data: string) => ({ text, callback_data });
/** Buttons under the staff message for whatever can happen next. */
export function buttons(id: number, status: Status, pay: PayType) {
  const rows = status === "new" ? [[btn("✅ Rozilik", `approve:${id}`), btn("❌ Rad etish", `reject:${id}`)]]
    : status === "confirmed" && pay === "installment" ? [[btn("💵 50% naqd olindi", `down:${id}:cash`), btn("💳 50% karta orqali olindi", `down:${id}:card`)], [btn("📲 50% SBP orqali olindi", `down:${id}:sbp`)], [btn("❌ Bekor qilish", `reject:${id}`)]]
    : status === "confirmed" ? [[btn("📦 Topshirildi", `deliver:${id}`), btn("❌ Bekor qilish", `reject:${id}`)]] : [];
  return { inline_keyboard: rows };
}

const day = (s: string | Date) => { const [y, m, d] = (typeof s === "string" ? s : s.toISOString()).slice(0, 10).split("-"); return `${d}.${m}.${y}`; };

/** Fails when the customer never opened a chat with the bot; the change itself still stands. */
export async function tell(chat: string, text: string, reply_markup?: object) {
  if (chat === "0") return false; // bought in the shop and not linked to the bot yet
  try { await tg("sendMessage", { chat_id: chat, text, ...(reply_markup && { reply_markup }) }); return true; } catch (e) { console.error((e as Error).message); return false; }
}

/** Payment 0 is what was taken on the spot; the parts follow in the next months, on the chosen day or else on today's. */
export async function writePayments(tx: Sql | TransactionSql, id: number, down: number, parts: number[], method: PayMethod, payDay?: number) {
  const today = todayMoscow(), dates = dueDates(today, payDay || Number(today.slice(8)), parts.length);
  if (down > 0) await tx`insert into payments (order_id, n, due, amount, paid_at, method) values (${id}, 0, ${today}::date, ${down}, now(), ${method})`;
  for (const [i, amount] of parts.entries())
    await tx`insert into payments (order_id, n, due, amount) values (${id}, ${i + 1}, ${dates[i]}::date, ${amount})`;
}

const linkCode = (id: number) => createHmac("sha256", process.env.WEBHOOK_SECRET ?? "").update(`link:${id}`).digest("base64url").slice(0, 20);
/** Opening this ties a sale made in the shop to the customer's Telegram, so the bot can write to them. */
export const linkFor = (id: number) => `https://t.me/${BOT}?start=d${id}-${linkCode(id)}`;

/** What the customer still owes on an order, one month per line. */
async function schedule(id: number) {
  const sql = await db();
  const { currency } = await getSettings();
  const rows = await sql`select due::text, amount from payments where order_id = ${id} and paid_at is null order by n`;
  return rows.map((r, i) => `${i + 1}) ${day(r.due)}: ${money(r.amount, currency)}`).join("\n");
}

/** Works once per sale, for the first person who opens the link. Null means the text was not a link code at all. */
export async function linkCustomer(from: number, name: string, username: string, code: string): Promise<{ ok: boolean; id: number; list: string } | null> {
  const m = /^d(\d{1,9})-([\w-]{20})$/.exec(code);
  if (!m) return null;
  const id = Number(m[1]);
  if (!timingSafeEqual(Buffer.from(m[2]), Buffer.from(linkCode(id)))) return { ok: false, id, list: "" };
  const sql = await db();
  const r = await sql`update orders set tg_id = ${from}, tg_name = ${name}, tg_username = ${username} where id = ${id} and tg_id in (0, ${from}) returning id`;
  return { ok: r.length > 0, id, list: r.length ? await schedule(id) : "" };
}

/** Tells staff that a customer says a payment was sent by SBP, with buttons to confirm or deny it. Payment 0 is the 50% up front. */
export async function announceClaim(id: number, n: number, receipt?: File) {
  const sql = await db();
  const [p] = n ? await sql`select o.details, p.amount, p.due::text, p.claim_file from payments p join orders o on o.id = p.order_id where p.order_id = ${id} and p.n = ${n}`
    : (await sql`select details, total, down_claim_file as claim_file from orders where id = ${id}`).map((o) => ({ ...o, amount: plan(o.total).down }) as any);
  const { currency } = await getSettings(), d = p.details;
  const text = `📲 <b>${esc([d.last_name, d.first_name, d.middle_name].filter(Boolean).join(" "))}</b> SBP orqali to'ladim dedi.\n№${id}, ${n ? `${n}-oy (${day(p.due)})` : "boshlang'ich to'lov (50%)"}: <b>${money(p.amount, currency)}</b>\nTelefoni: ${esc(d.phone)}\n\nChekning o'ziga ishonmang: pul bankka tushganini tekshirib, keyin tasdiqlang.`;
  const reply_markup = { inline_keyboard: [[btn("✅ Pul keldi", `month:${id}:${n}`), btn("❌ Pul kelmadi", `nopay:${id}:${n}`)]] };
  let [kind, file] = receipt ? [receipt.type === "application/pdf" ? "document" : "photo", ""] : (p.claim_file ?? ":").split(":");
  // The receipt is uploaded once; everybody after the first gets it by its Telegram id.
  for (const chat_id of await staffIds()) {
    try {
      if (!kind) { await tg("sendMessage", { chat_id, text, parse_mode: "HTML", reply_markup }); continue; }
      const method = kind === "photo" ? "sendPhoto" : "sendDocument";
      if (file) { await tg(method, { chat_id, [kind]: file, caption: text, parse_mode: "HTML", reply_markup }); continue; }
      const form = new FormData();
      form.set("chat_id", String(chat_id)); form.set("caption", text); form.set("parse_mode", "HTML"); form.set("reply_markup", JSON.stringify(reply_markup));
      form.set(kind, receipt!, kind === "photo" ? "chek.jpg" : "chek.pdf");
      const m = await tg(method, form);
      file = (kind === "photo" ? m.photo?.at(-1)?.file_id : m.document?.file_id) ?? "";
      const saved = `${kind}:${file}`;
      if (file) await (n ? sql`update payments set claim_file = ${saved} where order_id = ${id} and n = ${n}` : sql`update orders set down_claim_file = ${saved} where id = ${id}`);
    } catch (e) { console.error((e as Error).message); }
  }
}

/** Staff did not find the money: the payment is open again and the customer is told. */
export async function denyClaim(id: number, n: number) {
  const sql = await db();
  const [p] = !n ? await sql`update orders set down_claimed_at = null, down_claim_file = null where id = ${id} and status = 'confirmed' and down_claimed_at is not null returning tg_id::text`
    : await sql`update payments p set claimed_at = null, claim_file = null from orders o where o.id = p.order_id and p.order_id = ${id} and p.n = ${n}
    and p.paid_at is null and p.claimed_at is not null returning o.tg_id::text`;
  if (!p) return { changed: false, notified: false };
  const { phone } = await getSettings();
  const notified = await tell(p.tg_id, `❗️ №${id}: to'lovingiz do'konga tushmadi. O'tkazmani bank ilovasida tekshiring yoki do'konga murojaat qiling${phone && `: ${phone}`}.\n\n❗️ №${id}: платёж не поступил. Проверьте перевод в приложении банка или свяжитесь с магазином${phone && `: ${phone}`}.`);
  return { changed: true, notified };
}

/** Tells the customer and all staff about a new debt and its schedule. */
export async function announceDebt(id: number) {
  const sql = await db();
  const [o] = await sql`select tg_id::text, details, items from orders where id = ${id}`;
  const rows = await sql`select n, due::text, amount, method from payments where order_id = ${id} order by n`;
  const { currency } = await getSettings();
  const m = (n: number) => money(n, currency);
  const down = rows.find((r) => r.n === 0), monthly = rows.filter((r) => r.n > 0);
  const list = monthly.map((r) => `${r.n}) ${day(r.due)}: ${m(r.amount)}`).join("\n");
  const d = o.details, who = esc([d.last_name, d.first_name, d.middle_name].filter(Boolean).join(" "));
  const text = `📒 <b>${who}</b> nomiga №${id} bo'yicha ${monthly.length} oyga qarz yozildi${d.source === "shop" ? " (do'kondan)" : ""}.\n${esc(o.items.map((i: { name: string; color?: string; origin?: string }) => itemName(i)).join(", "))}\nOlindi: ${down ? `${m(down.amount)} (${METHOD[down.method as PayMethod]})` : m(0)}\nQoldi: ${m(monthly.reduce((s, r) => s + r.amount, 0))}\n\n${list}`;
  const [notified] = await Promise.all([
    tell(o.tg_id, `✅ №${id}: boshlang'ich to'lov olindi. To'lov jadvali:\n\n✅ №${id}: первый взнос получен. График платежей:\n\n${list}`),
    ...(await staffIds()).map((chat_id) => tg("sendMessage", { chat_id, text, parse_mode: "HTML" }).catch((e) => console.error((e as Error).message))),
  ]);
  return notified;
}

export type Result = { changed: boolean; notified: boolean; status?: Status; pay?: PayType };

export async function act(id: number, action: Action, method: PayMethod = "cash"): Promise<Result> {
  const sql = await db();
  const [from, to]: [Status[], Status] = {
    approve: [["new"], "confirmed"], reject: [["new", "confirmed"], "cancelled"], down: [["confirmed"], "active"],
    deliver: [["confirmed"], "done"], reopen: [["cancelled"], "new"],
  }[action] as [Status[], Status];

  // The status guard makes a second tap, or a tap by another cashier, a no-op.
  const done = await sql.begin(async (tx) => {
    const [o] = await tx`update orders set status = ${to} ${action === "down" || action === "deliver" ? tx`, sold_at = now()` : action === "reject" ? tx`, down_claimed_at = null, down_claim_file = null` : tx``} where id = ${id} and status in ${tx(from)}
      ${action === "down" ? tx`and pay_type = 'installment'` : action === "deliver" ? tx`and pay_type = 'cash'` : tx``}
      returning tg_id::text, pay_type, total, details`;
    if (o && action === "down") {
      const p = plan(o.total);
      await writePayments(tx, id, p.down, p.parts, method, Number(o.details.pay_day));
    }
    return o;
  });
  if (!done) {
    const [o] = await sql`select status, pay_type from orders where id = ${id}`;
    return { changed: false, notified: false, status: o?.status, pay: o?.pay_type };
  }

  const { currency, sbp_phone } = await getSettings();
  const m = (n: number) => money(n, currency);
  const inst = done.pay_type === "installment";
  let notified = false;
  if (action === "approve")
    notified = await tell(done.tg_id, inst
      ? `✅ №${id} arizangiz ma'qullandi. Boshlang'ich to'lov: ${m(plan(done.total).down)}, ${sbp_phone ? "naqd, karta yoki SBP orqali. SBP uchun pastdagi tugmani bosing va chekni shu yerda yuboring" : "naqd yoki karta orqali"}.\n\n✅ Заявка №${id} одобрена. Первый взнос: ${m(plan(done.total).down)}, ${sbp_phone ? "наличными, картой или по СБП. Для СБП нажмите кнопку ниже и там же отправьте чек" : "наличными или картой"}.`
      : `✅ №${id} buyurtmangiz tasdiqlandi.\n✅ Заказ №${id} подтверждён.`,
      inst && sbp_phone ? { inline_keyboard: [[{ text: "📲 SBP orqali to'lash / Оплатить по СБП", web_app: { url: `${site()}/?pay=${id}` } }]] } : undefined);
  if (action === "reject") notified = await tell(done.tg_id, inst ? `❌ №${id} arizangiz rad etildi.\n❌ Заявка №${id} отклонена.` : `❌ №${id} buyurtmangiz bekor qilindi.\n❌ Заказ №${id} отменён.`);
  if (action === "deliver") notified = await tell(done.tg_id, `🎉 №${id} buyurtmangiz topshirildi. Rahmat!\n🎉 Заказ №${id} выдан. Спасибо!`);
  if (action === "down") notified = await announceDebt(id);
  return { changed: true, notified, status: to, pay: done.pay_type };
}

/** Records one monthly payment, or the 50% up front when `n` is 0. The order closes itself when nothing is left to pay. */
export async function payMonth(id: number, n: number, method: PayMethod) {
  if (!n) return act(id, "down", method);
  const sql = await db();
  const r = await sql.begin(async (tx) => {
    const [p] = await tx`update payments set paid_at = now(), method = ${method} where order_id = ${id} and n = ${n} and paid_at is null returning amount`;
    if (!p) return null;
    const [o] = await tx`update orders set status = 'done' where id = ${id} and not exists
      (select 1 from payments where order_id = ${id} and paid_at is null) returning id`;
    const [c] = await tx`select tg_id::text from orders where id = ${id}`;
    const [left] = await tx`select coalesce(sum(amount), 0)::float as sum from payments where order_id = ${id} and paid_at is null`;
    return { amount: p.amount, closed: !!o, chat: c.tg_id, left: left.sum };
  });
  if (!r) return { changed: false, notified: false };
  const { currency } = await getSettings();
  const m = (v: number) => money(v, currency);
  const notified = await tell(r.chat, r.closed
    ? `🎉 №${id}: ${m(r.amount)} olindi. Qarzingiz to'liq yopildi, rahmat!\n🎉 №${id}: получено ${m(r.amount)}. Рассрочка полностью погашена, спасибо!`
    : `✅ №${id}: ${m(r.amount)} olindi. Qoldi: ${m(r.left)}.\n✅ №${id}: получено ${m(r.amount)}. Осталось: ${m(r.left)}.`);
  return { changed: true, notified };
}
