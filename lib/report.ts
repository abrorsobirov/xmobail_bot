import { db, getSettings } from "./db";
import { money, type Report } from "./shared";
import { esc } from "./telegram";

const TZ = "Europe/Moscow";
export const todayMoscow = () => new Date().toLocaleDateString("sv-SE", { timeZone: TZ });

export async function report(date: string): Promise<Report> {
  const sql = await db();
  const on = (col: string) => sql`(${sql(col)} at time zone ${TZ})::date = ${date}::date`;
  const [stock, sold, [orders], money_in, [debt]] = [
    await sql`select brand, model, count(*)::int as n from units where sold_at is null group by 1, 2 order by n desc, 1, 2`,
    await sql`select brand, model, count(*)::int as n from units where ${on("sold_at")} group by 1, 2 order by n desc, 1, 2`,
    await sql`select count(*) filter (where ${on("created_at")})::int as created, count(*) filter (where ${on("sold_at")})::int as sold from orders where details->>'source' is distinct from 'shop'`,
    await sql`select method, sum(amount)::float as sum from (
        select method, amount from payments where ${on("paid_at")}
        union all select 'cash', total from orders where pay_type = 'cash' and ${on("sold_at")}
        union all select sale_method, sale_price from units where order_id is null and ${on("sold_at")}) x group by method`,
    await sql`select coalesce(sum(p.amount), 0)::float as total, count(distinct p.order_id) filter (where p.due < ${date}::date)::int as late
      from payments p join orders o on o.id = p.order_id where p.paid_at is null and o.status = 'active'`,
  ];
  const got = (m: string) => (money_in.find((r) => r.method === m)?.sum as number) ?? 0;
  const list = (rows: readonly any[]) => rows.map((r) => ({ name: `${r.brand} ${r.model}`, n: r.n as number }));
  return { date, stock: list(stock), sold: list(sold), orders_new: orders.created, orders_sold: orders.sold, cash: got("cash"), card: got("card"), sbp: got("sbp"), debt: debt.total, late: debt.late };
}

export async function reportText(date = todayMoscow()) {
  const r = await report(date), { currency } = await getSettings();
  const m = (n: number) => money(n, currency), sum = (l: { n: number }[]) => l.reduce((s, x) => s + x.n, 0);
  const lines = (l: { name: string; n: number }[]) => [...l.slice(0, 25).map((x) => `   ${esc(x.name)}: ${x.n} ta`), ...(l.length > 25 ? [`   va yana ${l.length - 25} xil model`] : [])];
  return [`📊 <b>Kunlik hisobot, ${date.split("-").reverse().join(".")}</b>`, "",
    `📱 Omborda: <b>${sum(r.stock)} ta telefon</b>`, ...lines(r.stock), "",
    `✅ Bugun sotildi: <b>${sum(r.sold)} ta telefon</b>`, ...lines(r.sold), "",
    `🛒 Yangi buyurtma va ariza: ${r.orders_new}`, `📦 Topshirilgan buyurtma: ${r.orders_sold}`, "",
    `💵 Naqd tushum: ${m(r.cash)}`, `💳 Karta orqali: ${m(r.card)}`, `📲 SBP orqali: ${m(r.sbp)}`, `<b>Jami tushum: ${m(r.cash + r.card + r.sbp)}</b>`, "",
    `📒 Mijozlar qarzi: ${m(r.debt)}`, ...(r.late ? [`⚠️ To'lovi kechikkanlar: ${r.late}`] : [])].join("\n");
}
