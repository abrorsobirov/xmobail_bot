import { db, getSettings } from "@/lib/db";
import { announceClaim } from "@/lib/flow";
import { handler, HttpError, need } from "@/lib/http";
import { plan, todayMoscow } from "@/lib/shared";

/** What the customer has to pay next on their own order: the 50% once it is approved (payment 0), then the earliest unpaid month. */
async function nextOf(user: number, id: number) {
  need(Number.isInteger(id) && id > 0 && id < 2 ** 31);
  const sql = await db();
  const [o] = await sql`select total, down_claimed_at is not null as claimed from orders where id = ${id} and tg_id = ${user} and status = 'confirmed' and pay_type = 'installment'`;
  if (o) return { n: 0, due: todayMoscow(), amount: plan(o.total).down, claimed: o.claimed as boolean };
  const [p] = await sql`select p.n, p.due::text, p.amount, p.claimed_at is not null as claimed from payments p join orders o on o.id = p.order_id
    where o.id = ${id} and o.tg_id = ${user} and o.status = 'active' and p.paid_at is null order by p.n limit 1`;
  if (!p) throw new HttpError(404, "nothing_due");
  return p;
}

/** Where to send the money. Only someone who owes the shop gets to see it. */
export const GET = handler(async (req, { user }) => {
  const p = await nextOf(user.id, Number(new URL(req.url).searchParams.get("id")));
  const s = await getSettings();
  return { ...p, phone: s.sbp_phone, bank: s.sbp_bank, name: s.sbp_name };
});

export const maxDuration = 60;

/** "I have paid", with the bank's receipt: nothing counts as paid until staff find the money and confirm it. */
export const POST = handler(async (req, { user }) => {
  const form = await req.formData();
  const id = Number(form.get("id")), n = Number(form.get("n")), receipt = form.get("receipt");
  need(receipt instanceof File && receipt.size > 0 && receipt.size <= 4_000_000 && ["image/jpeg", "application/pdf"].includes(receipt.type), "receipt");
  const p = await nextOf(user.id, id);
  need(p.n === n, "nothing_due");
  need((await getSettings()).sbp_phone, "no_sbp");
  const sql = await db();
  const r = n === 0 ? await sql`update orders set down_claimed_at = now() where id = ${id} and status = 'confirmed' and down_claimed_at is null returning id`
    : await sql`update payments set claimed_at = now() where order_id = ${id} and n = ${n} and paid_at is null and claimed_at is null returning n`;
  if (r.length) await announceClaim(id, n, receipt as File);
  return { ok: true };
});
