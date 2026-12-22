export const CATEGORIES = ["phones", "headphones", "chargers", "powerbanks", "cases", "watches"] as const;
export type Category = (typeof CATEGORIES)[number];
/** The shop's three top-level sections. Phones are split by condition, then by brand; accessories by category. */
export const SECTIONS = ["new", "used", "accessories"] as const;
export type Section = (typeof SECTIONS)[number];
export type Condition = "new" | "used";
export const OTHER = "Other";
export const BRANDS = ["Samsung", "Apple", "Xiaomi", "Honor", "Huawei", "Realme", "Tecno", "Infinix", OTHER] as const;
export const sectionOf = (p: { category: string; condition: Condition }): Section => (p.category === "phones" ? p.condition : "accessories");

export const STATUSES = ["new", "confirmed", "active", "done", "cancelled"] as const;
export type Status = (typeof STATUSES)[number];
export type PayType = "cash" | "installment";

export const MONTHS = 3;
export const DOWN_PERCENT = 50;

export type RegVia = "paper" | "amina";
export type Doc = "face" | "passport" | "registration_front" | "registration_back" | "amina" | "migration_front" | "migration_back" | "patent_front" | "patent_back";
/** Countries whose citizens work in Russia on a patent. Kyrgyzstan and Kazakhstan (EAEU) need none, and Turkmenistan has a visa regime. */
export const needsPatent = (citizenship?: string) => ["uz", "tj"].includes(citizenship ?? "");
/** Pictures needed for an installment application, in order. Russian citizens have no migration card and do not use Amina. */
export const docsFor = (via: RegVia, citizenship?: string, patent = true): Doc[] => [
  "face", "passport",
  ...(via === "amina" && citizenship !== "ru" ? ["amina" as const] : ["registration_front" as const, "registration_back" as const]),
  ...(citizenship === "ru" ? [] : ["migration_front" as const, "migration_back" as const]),
  ...(patent && needsPatent(citizenship) ? ["patent_front" as const, "patent_back" as const] : []),
];
/** Abror's rule: without a location the application is not accepted. Set to false to accept it with a note instead. */
export const LOCATION_REQUIRED = true;
export const CITIZENSHIPS = ["uz", "tj", "kg", "kz", "tm", "ru"] as const;
export const PASSPORT_FIELDS = ["passport_number", "birth_date", "passport_issued", "passport_expires", "passport_by"] as const;
export type PassportField = "citizenship" | (typeof PASSPORT_FIELDS)[number];
/** What is wrong with the typed passport details, by field. A Russian internal passport has no expiry date. */
export function passportProblems(d: Record<string, string | undefined>, today: string) {
  const out: Partial<Record<PassportField, "required" | "e_passport" | "e_date" | "e_expired">> = {};
  const day = (k: PassportField) => {
    const v = d[k];
    if (!v) out[k] = "required";
    else if (!/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || v < "1900-01-01" || v > "2100-01-01") out[k] = "e_date";
  };
  if (!(CITIZENSHIPS as readonly string[]).includes(d.citizenship ?? "")) out.citizenship = "required";
  if (!d.passport_number?.trim()) out.passport_number = "required";
  else if (!/^[\p{L}\d]{5,16}$/u.test(d.passport_number.replace(/[\s№-]/g, ""))) out.passport_number = "e_passport";
  if (!d.passport_by?.trim()) out.passport_by = "required";
  day("birth_date"); day("passport_issued");
  if (d.citizenship !== "ru") day("passport_expires");
  if (!out.birth_date && d.birth_date! >= today) out.birth_date = "e_date";
  if (!out.passport_issued && (d.passport_issued! > today || (!out.birth_date && d.passport_issued! <= d.birth_date!))) out.passport_issued = "e_date";
  if (d.citizenship !== "ru" && !out.passport_expires && d.passport_expires! < today) out.passport_expires = "e_expired";
  return out;
}

export type PayMethod = "cash" | "card" | "sbp";
/** As staff read it. */
export const METHOD: Record<PayMethod, string> = { cash: "naqd", card: "karta", sbp: "SBP" };
/** Reminders start this many days before a monthly payment. */
export const DAYS_BEFORE = 5;
export const BOT = "x_mobail_bot";
export type Payment = { n: number; due: string; amount: number; paid_at: string | null; method: PayMethod | null; claimed: boolean };
export type Action = "approve" | "reject" | "down" | "deliver" | "reopen";

export type Product = {
  id: number; category: Category; brand: string; condition: Condition; name: string; description: string;
  price_cash: number; price_installment: number; in_stock: boolean; is_sample: boolean; images: number[];
};
export type Unit = { id: number; imei: string; brand: string; model: string; note: string; added_at: string;
  condition: Condition; price_cash: number | null; price_installment: number | null };
export type Report = {
  date: string; stock: { name: string; n: number }[]; sold: { name: string; n: number }[]; orders_new: number; orders_sold: number;
  cash: number; card: number; sbp: number; debt: number; late: number;
};
/** 15 digits whose last one is a Luhn check digit, so a mistyped number is caught before it is saved. */
export function validImei(s: string) {
  if (!/^\d{15}$/.test(s) || /^0+$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) { let d = Number(s[i]); if (i % 2) d = d > 4 ? d * 2 - 9 : d * 2; sum += d; }
  return sum % 10 === 0;
}

export type Settings = { currency: string; phone: string; pickup_address: string; delivery: boolean;
  /** Where customers send monthly payments. Blank in what the shop screen gets; `sbp` says whether it is set up. */
  sbp_phone: string; sbp_bank: string; sbp_name: string; sbp?: boolean };
export type OrderItem = { id: number; name: string; price: number; qty: number };
export type Order = {
  id: number; pay_type: PayType; items: OrderItem[]; total: number; details: Record<string, string>;
  status: Status; created_at: string; tg_name?: string; tg_username?: string; payments: Payment[]; imeis?: string[]; link?: string | null;
};

/** 50% up front; the remainder in three payments, with rounding absorbed by the last one. */
export function plan(total: number) {
  const down = Math.ceil((total * DOWN_PERCENT) / 100);
  const parts = split(total - down, MONTHS);
  return { down, parts, monthly: parts[0], last: parts[MONTHS - 1] };
}

export const todayMoscow = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });
export const validPayDay = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 31;
/** Due dates on the chosen day of each month after `today`; a shorter month uses its last day. */
export function dueDates(today: string, day: number, months: number) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: months }, (_, i) => {
    const last = new Date(Date.UTC(y, m + i + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m + i, Math.min(day, last))).toISOString().slice(0, 10);
  });
}

/** Equal monthly parts in whole units, with rounding absorbed by the last one. */
export function split(rest: number, months: number) {
  const each = Math.floor(rest / months);
  return Array.from({ length: months }, (_, i) => (i === months - 1 ? rest - each * (months - 1) : each));
}

export function money(n: number, currency: string) {
  const s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return currency === "$" ? `$${s}` : `${s}\u00a0${currency}`;
}

export const validPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  return /^[+\d\s()-]+$/.test(s.trim()) && d.length >= 9 && d.length <= 15;
};
