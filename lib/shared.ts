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
export type Doc = "face" | "passport" | "registration_front" | "registration_back" | "amina" | "migration_front" | "migration_back";
/** Pictures needed for an installment application, in the order they are asked for. */
export const docsFor = (via: RegVia): Doc[] => [
  "face", "passport", ...(via === "amina" ? ["amina" as const] : ["registration_front" as const, "registration_back" as const]),
  "migration_front", "migration_back",
];
export type PayMethod = "cash" | "card";
export type Payment = { n: number; due: string; amount: number; paid_at: string | null; method: PayMethod | null };
export type Action = "approve" | "reject" | "down" | "deliver" | "reopen";

export type Product = {
  id: number; category: Category; brand: string; condition: Condition; name: string; description: string;
  price_cash: number; price_installment: number; in_stock: boolean; is_sample: boolean; images: number[];
};
export type Unit = { id: number; imei: string; brand: string; model: string; note: string; added_at: string };
export type Report = {
  date: string; stock: { name: string; n: number }[]; sold: { name: string; n: number }[]; orders_new: number; orders_sold: number;
  cash: number; card: number; debt: number; late: number;
};
/** 15 digits whose last one is a Luhn check digit, so a mistyped number is caught before it is saved. */
export function validImei(s: string) {
  if (!/^\d{15}$/.test(s) || /^0+$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) { let d = Number(s[i]); if (i % 2) d = d > 4 ? d * 2 - 9 : d * 2; sum += d; }
  return sum % 10 === 0;
}

export type Settings = { currency: string; phone: string; pickup_address: string; delivery: boolean };
export type OrderItem = { id: number; name: string; price: number; qty: number };
export type Order = {
  id: number; pay_type: PayType; items: OrderItem[]; total: number; details: Record<string, string>;
  status: Status; created_at: string; tg_name?: string; tg_username?: string; payments: Payment[]; imeis?: string[];
};

/** 50% up front; the remainder in three payments, with rounding absorbed by the last one. */
export function plan(total: number) {
  const down = Math.ceil((total * DOWN_PERCENT) / 100);
  const rest = total - down;
  const monthly = Math.floor(rest / MONTHS);
  return { down, monthly, last: rest - monthly * (MONTHS - 1) };
}

export function money(n: number, currency: string) {
  const s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return currency === "$" ? `$${s}` : `${s}\u00a0${currency}`;
}

export const validPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  return /^[+\d\s()-]+$/.test(s.trim()) && d.length >= 9 && d.length <= 15;
};
