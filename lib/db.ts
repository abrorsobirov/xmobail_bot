import postgres from "postgres";
import type { Product, Settings } from "./shared";

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __sql?: Sql; __ready?: Promise<void> };

function client(): Sql {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (g.__sql ??= postgres(process.env.DATABASE_URL, {
    prepare: false, max: Number(process.env.DB_MAX ?? 3), idle_timeout: 20, onnotice: () => {},
  }));
}

const DEFAULTS: Settings = { currency: "₽", phone: "", pickup_address: "", delivery: true, sbp_phone: "", sbp_bank: "", sbp_name: "" };

const SAMPLES: [string, string, string, number, number][] = [
  ["phones", "iPhone 15 128 GB", "6,1 dyuymli ekran, 48 MP kamera, USB-C.", 64990, 74990],
  ["phones", "Samsung Galaxy A55 256 GB", "6,6 dyuymli Super AMOLED ekran, 5000 mAh batareya.", 34990, 40990],
  ["phones", "Redmi Note 13 Pro 256 GB", "200 MP kamera, 120 Hz ekran, tez quvvatlash.", 24990, 28990],
  ["headphones", "AirPods Pro 2", "Shovqinni yo'qotish, USB-C g'ilof.", 19990, 23490],
  ["chargers", "USB-C quvvatlagich 20 W", "iPhone va Android uchun tez quvvatlash.", 1490, 1890],
  ["powerbanks", "Power bank 20 000 mAh", "Bir vaqtda ikkita qurilmani quvvatlaydi.", 2490, 2990],
  ["cases", "Silikon g'ilof, iPhone 15", "Yumshoq ichki qatlam, MagSafe.", 990, 1290],
  ["watches", "Apple Watch SE 44 mm", "Yurak urishi, sport va bildirishnomalar.", 23990, 27990],
];

async function init() {
  const sql = client();
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(724001)`;
    await tx`create table if not exists products (
      id serial primary key, category text not null, name text not null, description text not null default '',
      price_cash integer not null, price_installment integer not null, in_stock boolean not null default true,
      is_sample boolean not null default false, images integer[] not null default '{}',
      created_at timestamptz not null default now())`;
    await tx`alter table products add column if not exists brand text not null default ''`;
    await tx`alter table products add column if not exists condition text not null default 'new'`;
    await tx`alter table products add column if not exists color text not null default ''`;
    await tx`alter table products add column if not exists origin text not null default ''`;
    await tx`create table if not exists images (id serial primary key, mime text not null, data bytea not null)`;
    await tx`create table if not exists orders (
      id serial primary key, request_id text not null unique, tg_id bigint not null, tg_name text not null default '',
      tg_username text not null default '', pay_type text not null, items jsonb not null, total double precision not null,
      details jsonb not null, status text not null default 'new', created_at timestamptz not null default now(), sold_at timestamptz)`;
    await tx`create index if not exists orders_tg on orders (tg_id, created_at desc)`;
    // n = 0 is the 50% taken up front, 1..3 are the monthly payments.
    await tx`create table if not exists payments (
      order_id integer not null references orders(id) on delete cascade, n integer not null, due date not null,
      amount double precision not null, paid_at timestamptz, method text, primary key (order_id, n))`;
    // Set when the customer says the money was sent; cleared when staff do not find it.
    await tx`alter table payments add column if not exists claimed_at timestamptz`;
    // The receipt itself stays in Telegram: "photo:<file_id>" or "document:<file_id>".
    await tx`alter table payments add column if not exists claim_file text`;
    await tx`alter table orders add column if not exists reminded_on date`;
    // The same for the 50% up front, which has no payments row until staff confirm it.
    await tx`alter table orders add column if not exists down_claimed_at timestamptz`;
    await tx`alter table orders add column if not exists down_claim_file text`;
    await tx`create table if not exists units (
      id serial primary key, imei text not null unique, brand text not null, model text not null, note text not null default '',
      added_at timestamptz not null default now(), sold_at timestamptz, order_id integer references orders(id) on delete set null,
      sale_price double precision, sale_method text)`;
    await tx`alter table units add column if not exists condition text not null default 'new'`;
    await tx`alter table units add column if not exists color text not null default ''`;
    await tx`alter table units add column if not exists origin text not null default ''`;
    await tx`alter table units add column if not exists price_cash integer`;
    await tx`alter table units add column if not exists price_installment integer`;
    await tx`alter table units add column if not exists product_id integer references products(id) on delete set null`;
    await tx`create table if not exists tac_names (tac text primary key, brand text not null, model text not null)`;
    await tx`create table if not exists panel_auth (role text primary key, hash text not null, salt text not null)`;
    await tx`create table if not exists staff (tg_id bigint primary key, role text not null, name text not null, until timestamptz not null)`;
    await tx`create table if not exists owners (tg_id bigint primary key)`;
    await tx`create table if not exists langs (tg_id bigint primary key, lang text not null)`;
    await tx`create table if not exists location_refusals (tg_id bigint primary key, at timestamptz not null default now())`;
    await tx`create table if not exists login_fails (tg_id bigint not null, at timestamptz not null default now())`;
    await tx`create table if not exists settings (id integer primary key check (id = 1), data jsonb not null)`;
    const created = await tx`insert into settings (id, data) values (1, ${tx.json(DEFAULTS)}) on conflict do nothing returning id`;
    // Samples go in only on the very first run, so deleting them is permanent.
    if (created.length)
      for (const [category, name, description, cash, inst] of SAMPLES)
        await tx`insert into products (category, name, description, price_cash, price_installment, is_sample)
          values (${category}, ${name}, ${description}, ${cash}, ${inst}, true)`;
    // Phones saved before brands existed; anything unrecognised lands under "other".
    await tx`update products set brand = case when name ilike '%iphone%' or name ilike '%apple%' then 'Apple' when name ilike '%samsung%' or name ilike '%galaxy%' then 'Samsung'
      when name ilike '%redmi%' or name ilike '%xiaomi%' or name ilike '%poco%' then 'Xiaomi' else 'Other' end where category = 'phones' and brand = ''`;
  });
}

export async function db(): Promise<Sql> {
  g.__ready ??= init();
  try { await g.__ready; } catch (e) { g.__ready = undefined; throw e; }
  return client();
}

/** `chosen` is false for a guess from Telegram, which never replaces what the person picked in the app. */
export async function saveLang(id: number, lang: "uz" | "ru", chosen: boolean) {
  const sql = await db();
  await sql`insert into langs (tg_id, lang) values (${id}, ${lang}) on conflict (tg_id) ${chosen ? sql`do update set lang = excluded.lang` : sql`do nothing`}`;
}

export async function getSettings(): Promise<Settings> {
  const sql = await db();
  const [row] = await sql`select data from settings where id = 1`;
  return { ...DEFAULTS, ...row?.data };
}

export async function getProducts(): Promise<Product[]> {
  const sql = await db();
  return (await sql`select id, category, brand, condition, color, origin, name, description, price_cash, price_installment, in_stock, is_sample, images
    from products order by in_stock desc, (category = 'phones') desc, id desc`) as unknown as Product[];
}
