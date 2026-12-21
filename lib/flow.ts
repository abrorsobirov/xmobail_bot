import type { Sql, TransactionSql } from "postgres";
import { db, getSettings } from "./db";
import { money, plan, type Action, type PayMethod, type PayType, type Status } from "./shared";
import { staffIds } from "./staff";
import { esc, tg } from "./telegram";

export const SELECT_PAYMENTS = (sql: Sql) => sql`coalesce((select json_agg(json_build_object('n', p.n, 'due', p.due, 'amount', p.amount,
  'paid_at', p.paid_at, 'method', p.method) order by p.n) from payments p where p.order_id = orders.id), '[]'::json) as payments`;

const btn = (text: string, callback_data: string) => ({ text, callback_data });
/** Buttons under the staff message for whatever can happen next. */
export function buttons(id: number, status: Status, pay: PayType) {
  const rows = status === "new" ? [[btn("✅ Rozilik", `approve:${id}`), btn("❌ Rad etish", `reject:${id}`)]]
    : status === "confirmed" && pay === "installment" ? [[btn("💵 50% naqd olindi", `down:${id}:cash`), btn("💳 50% karta orqali olindi", `down:${id}:card`)], [btn("❌ Bekor qilish", `reject:${id}`)]]
    : status === "confirmed" ? [[btn("📦 Topshirildi", `deliver:${id}`), btn("❌ Bekor qilish", `reject:${id}`)]] : [];
  return { inline_keyboard: rows };
}

const day = (s: string | Date) => { const [y, m, d] = (typeof s === "string" ? s : s.toISOString()).slice(0, 10).split("-"); return `${d}.${m}.${y}`; };

/** Fails when the customer never opened a chat with the bot; the change itself still stands. */
async function tell(chat: string, text: string) {
  if (chat === "0") return false; // bought in the shop, not known to the bot
  try { await tg("sendMessage", { chat_id: chat, text }); return true; } catch (e) { console.error((e as Error).message); return false; }
}

/** Payment 0 is what was taken on the spot; the parts follow on the same day of each next month. */
export async function writePayments(tx: Sql | TransactionSql, id: number, down: number, parts: number[], method: PayMethod) {
  if (down > 0) await tx`insert into payments (order_id, n, due, amount, paid_at, method) values (${id}, 0, (now() at time zone 'Europe/Moscow')::date, ${down}, now(), ${method})`;
  for (const [i, amount] of parts.entries())
    await tx`insert into payments (order_id, n, due, amount) values (${id}, ${i + 1}, ((now() at time zone 'Europe/Moscow')::date + make_interval(months => ${i + 1}::int))::date, ${amount})`;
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
  const text = `📒 <b>${who}</b> nomiga №${id} bo'yicha ${monthly.length} oyga qarz yozildi${d.source === "shop" ? " (do'kondan)" : ""}.\n${esc(o.items.map((i: { name: string }) => i.name).join(", "))}\nOlindi: ${down ? `${m(down.amount)} (${down.method === "card" ? "karta" : "naqd"})` : m(0)}\nQoldi: ${m(monthly.reduce((s, r) => s + r.amount, 0))}\n\n${list}`;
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
    const [o] = await tx`update orders set status = ${to} ${action === "down" || action === "deliver" ? tx`, sold_at = now()` : tx``} where id = ${id} and status in ${tx(from)}
      ${action === "down" ? tx`and pay_type = 'installment'` : action === "deliver" ? tx`and pay_type = 'cash'` : tx``}
      returning tg_id::text, pay_type, total, details`;
    if (o && action === "down") {
      const p = plan(o.total);
      await writePayments(tx, id, p.down, p.parts, method);
    }
    return o;
  });
  if (!done) {
    const [o] = await sql`select status, pay_type from orders where id = ${id}`;
    return { changed: false, notified: false, status: o?.status, pay: o?.pay_type };
  }

  const { currency } = await getSettings();
  const m = (n: number) => money(n, currency);
  const inst = done.pay_type === "installment";
  let notified = false;
  if (action === "approve")
    notified = await tell(done.tg_id, inst
      ? `✅ №${id} arizangiz ma'qullandi. Boshlang'ich to'lov: ${m(plan(done.total).down)}, naqd yoki karta orqali.\n\n✅ Заявка №${id} одобрена. Первый взнос: ${m(plan(done.total).down)}, наличными или картой.`
      : `✅ №${id} buyurtmangiz tasdiqlandi.\n✅ Заказ №${id} подтверждён.`);
  if (action === "reject") notified = await tell(done.tg_id, inst ? `❌ №${id} arizangiz rad etildi.\n❌ Заявка №${id} отклонена.` : `❌ №${id} buyurtmangiz bekor qilindi.\n❌ Заказ №${id} отменён.`);
  if (action === "deliver") notified = await tell(done.tg_id, `🎉 №${id} buyurtmangiz topshirildi. Rahmat!\n🎉 Заказ №${id} выдан. Спасибо!`);
  if (action === "down") notified = await announceDebt(id);
  return { changed: true, notified, status: to, pay: done.pay_type };
}

/** Records one monthly payment. The order closes itself when nothing is left to pay. */
export async function payMonth(id: number, n: number, method: PayMethod) {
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
