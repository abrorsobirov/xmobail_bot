import { db, getSettings } from "@/lib/db";
import { checkScreenshot } from "@/lib/ocr";
import { buttons, SELECT_PAYMENTS } from "@/lib/flow";
import { handler, HttpError, need } from "@/lib/http";
import { staffIds } from "@/lib/staff";
import { esc, tg } from "@/lib/telegram";
import { docsFor, dueDates, itemName, LOCATION_REQUIRED, money, MONTHS, needsPatent, PASSPORT_FIELDS, passportProblems, plan, todayMoscow, validPayDay, validPhone, type OrderItem, type PayType, type RegVia } from "@/lib/shared";

export const maxDuration = 60;

export const GET = handler(async (_req, { user }) => {
  const sql = await db();
  return sql`select id, pay_type, items, total, status, created_at, ${SELECT_PAYMENTS(sql)} from orders
    where tg_id = ${user.id} order by id desc limit 50`;
});

const REQUIRED = {
  cash: ["first_name", "phone"],
  installment: ["last_name", "first_name", "middle_name", "phone", "extra_name", "extra_phone", "uz_name", "uz_phone"],
} as const;

const DOC_LABELS: Record<string, string> = {
  face: "Yuzi", amina: "Amina registratsiyasi", passport: "Pasport", registration_front: "Registratsiya (old)", registration_back: "Registratsiya (orqa)",
  migration_front: "Migratsion karta (old)", migration_back: "Migratsion karta (orqa)",
  patent_front: "Patent (old)", patent_back: "Patent (orqa)",
};

const COUNTRY: Record<string, string> = { uz: "O'zbekiston", tj: "Tojikiston", kg: "Qirg'iziston", kz: "Qozog'iston", tm: "Turkmaniston", ru: "Rossiya" };
const dmy = (s: string) => s.split("-").reverse().join(".");

const AMINA: Record<string, string> = {
  match: "✅ Amina: ism va familiya arizaga mos",
  differ: "⚠️ Amina: ism yoki familiya arizaga mos kelmadi, rasmni o'zingiz tekshiring",
  unread: "⚠️ Amina: rasmni o'qib bo'lmadi, o'zingiz tekshiring",
};

export const POST = handler(async (req, { user }) => {
  const form = await req.formData();
  let input: any;
  try { input = JSON.parse(String(form.get("order"))); } catch { throw new HttpError(400, "invalid"); }
  need(input && typeof input === "object");
  const pay: PayType = input.pay_type;
  need(pay === "cash" || pay === "installment");
  need(typeof input.request_id === "string" && /^[\w-]{8,64}$/.test(input.request_id));
  need(Array.isArray(input.items) && input.items.length > 0 && input.items.length <= 30);

  const d: Record<string, string> = {};
  for (const k of [...REQUIRED.installment, "delivery", "address", "comment"]) {
    const v = input.details?.[k];
    if (typeof v === "string" && v.trim()) d[k] = v.trim().slice(0, 300);
  }
  for (const k of REQUIRED[pay]) need(d[k], "fields");
  for (const k of ["phone", "extra_phone", "uz_phone"]) if (d[k]) need(validPhone(d[k]), "phone");

  const settings = await getSettings();
  d.delivery = d.delivery === "delivery" && settings.delivery ? "delivery" : "pickup";
  if (d.delivery === "delivery") need(d.address, "fields"); else delete d.address;

  const photos: [string, Blob][] = [];
  // Like the photos, typed passport details go to staff in Telegram only and are kept out of `d`, which is saved.
  const pass: Record<string, string> = {};
  let place = "📍 Joylashuv berilmadi";
  if (pay === "installment") {
    need(input.consent === true, "fields");
    for (const k of ["citizenship", ...PASSPORT_FIELDS]) {
      const v = input.details?.[k];
      if (typeof v === "string") pass[k] = v.trim().slice(0, 200);
    }
    need(!Object.keys(passportProblems(pass, todayMoscow())).length, "fields");
    need(validPayDay(input.pay_day), "fields");
    d.pay_day = String(input.pay_day);
    const l = input.place;
    if (l && [l.lat, l.lon].every(Number.isFinite) && Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 180) {
      const at = `${l.lat.toFixed(6)},${l.lon.toFixed(6)}`, [lat, lon] = at.split(",");
      place = `📍 <a href="https://yandex.ru/maps/?pt=${lon},${lat}&amp;z=17&amp;l=map">Mijoz joylashuvi</a> (${at}${Number.isFinite(l.accuracy) ? `, aniqligi ${Math.round(l.accuracy)} m` : ""})`;
    } else need(!LOCATION_REQUIRED, "location");
    const via: RegVia = input.reg_via === "amina" && pass.citizenship !== "ru" ? "amina" : "paper";
    d.reg_via = via;
    for (const k of docsFor(via, pass.citizenship, input.patent !== false)) {
      const f = form.get(k);
      need(f instanceof Blob && f.type === "image/jpeg" && f.size > 1000 && f.size < 900_000, "photos");
      photos.push([k, f as Blob]);
    }
  }

  const sql = await db();
  const [dup] = await sql`select id from orders where request_id = ${input.request_id} and tg_id = ${user.id}`;
  if (dup) return { id: dup.id };
  const [{ n }] = await sql`select count(*)::int as n from orders where tg_id = ${user.id} and created_at > now() - interval '1 hour'`;
  if (n >= 10) throw new HttpError(429, "too_many");

  const want = new Map<number, number>();
  for (const i of input.items) {
    need(Number.isInteger(i?.id) && Number.isInteger(i?.qty) && i.qty >= 1 && i.qty <= 20);
    want.set(i.id, i.qty);
  }
  const rows = await sql`select id, name, category, condition, color, origin, price_cash, price_installment from products where in_stock and id in ${sql([...want.keys()])}`;
  if (rows.length !== want.size) throw new HttpError(409, "stock");
  const items: OrderItem[] = rows.map((p) => ({
    id: p.id, name: p.category === "phones" && p.condition === "used" ? `${p.name} (b/u)` : p.name, ...(p.color && { color: p.color }), ...(p.origin && { origin: p.origin }), price: pay === "cash" ? p.price_cash : p.price_installment, qty: want.get(p.id)!,
  }));
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  // The customer must have seen the price they are ordering at.
  if (total !== input.total) throw new HttpError(409, "price");

  const shot = photos.find(([k]) => k === "amina")?.[1];
  if (shot) d.amina = await checkScreenshot(Buffer.from(await shot.arrayBuffer()), d.last_name, d.first_name);

  const name = [user.first_name, user.last_name].filter(Boolean).join(" ");
  const [order] = await sql`insert into orders (request_id, tg_id, tg_name, tg_username, pay_type, items, total, details)
    values (${input.request_id}, ${user.id}, ${name}, ${user.username ?? ""}, ${pay}, ${sql.json(items)}, ${total}, ${sql.json(d)})
    on conflict (request_id) do nothing returning id`;
  if (!order) throw new HttpError(409, "retry");

  const m = (v: number) => money(v, settings.currency);
  const p = plan(total);
  const text = [
    `${pay === "cash" ? "🛒 <b>Yangi buyurtma" : "📝 <b>Muddatli to'lovga ariza"} №${order.id}</b>`,
    pay === "cash" ? "💵 Naqd to'lov" : `📅 Muddatli to'lov, ${MONTHS} oy`, "",
    ...items.map((i) => `• ${esc(itemName(i))} × ${i.qty} = ${m(i.price * i.qty)}`),
    `<b>Jami: ${m(total)}</b>`,
    ...(pay === "installment" ? [`Boshlang'ich to'lov: ${m(p.down)}`, `Oyiga: ${m(p.monthly)}`, `📆 To'lov kuni: har oyning ${d.pay_day}-sanasi`,
      ...dueDates(todayMoscow(), Number(d.pay_day), p.parts.length).map((x, i) => `   ${dmy(x)}: ${m(p.parts[i])}`)] : []), "",
    `👤 ${esc([d.last_name, d.first_name, d.middle_name].filter(Boolean).join(" "))}`,
    `📞 ${esc(d.phone)}`,
    ...(pass.citizenship ? ["", `🌍 Fuqaroligi: ${esc(COUNTRY[pass.citizenship]!)}`, `🪪 Pasport: ${esc(pass.passport_number.toUpperCase())}`, `Tug'ilgan sana: ${dmy(pass.birth_date)}`,
      `Berilgan: ${dmy(pass.passport_issued)}, ${esc(pass.passport_by)}`, ...(pass.citizenship === "ru" ? [] : [`Amal qiladi: ${dmy(pass.passport_expires)} gacha`]), ""] : []),
    ...(d.extra_phone ? [`📞 Qo'shimcha: ${esc(d.extra_name)}, ${esc(d.extra_phone)}`] : []),
    ...(d.uz_phone ? [`🇺🇿 O'zbekistonda: ${esc(d.uz_name)}, ${esc(d.uz_phone)}`] : []),
    ...(pay === "installment" && needsPatent(pass.citizenship) ? [input.patent === false ? "⚠️ Patenti yo'q dedi" : "📄 Patent rasmlari yuborildi"] : []),
    ...(pay === "installment" ? [place] : []),
    ...(d.amina ? [AMINA[d.amina]] : []),
    d.delivery === "delivery" ? `🚚 Yetkazish: ${esc(d.address)}` : "🏬 Olib ketadi",
    ...(d.comment ? [`💬 ${esc(d.comment)}`] : []),
    `Telegram: <a href="tg://user?id=${user.id}">${esc(name || user.id)}</a>${user.username ? ` @${esc(user.username)}` : ""}`,
  ].join("\n");

  // Identity photos are never stored by the app: they go straight to the shop owner's Telegram.
  const results = await Promise.allSettled((await staffIds()).map(async (chat) => {
    if (photos.length) {
      const f = new FormData();
      f.set("chat_id", String(chat));
      f.set("media", JSON.stringify(photos.map(([k]) => ({ type: "photo", media: `attach://${k}`, caption: `№${order.id} · ${DOC_LABELS[k]}` }))));
      for (const [k, b] of photos) f.set(k, b, `${k}.jpg`);
      await tg("sendMediaGroup", f);
    }
    await tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", reply_markup: buttons(order.id, "new", pay) });
  }));
  for (const r of results) if (r.status === "rejected") console.error(String(r.reason?.message ?? r.reason));
  if (!results.some((r) => r.status === "fulfilled")) {
    // Nobody received it, so the customer must not be told it went through.
    await sql`delete from orders where id = ${order.id}`;
    throw new HttpError(502, "notify");
  }
  return { id: order.id };
});
