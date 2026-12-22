"use client";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { Category, Color, Origin, OrderItem, PayType, Product, Settings } from "@/lib/shared";
import { colorName, COLORS, dueDates, isColor, itemName, ORIGINS, originName, originsOf, money, plan, todayMoscow } from "@/lib/shared";
import type { Lang, T } from "@/lib/i18n";
import { buzz, wa } from "@/lib/client";

export type Cart = Record<number, number>;
export type Ctx = {
  t: T; lang: Lang; settings: Settings; products: Product[]; pay: PayType; setPay: (p: PayType) => void;
  cart: Cart; setQty: (id: number, n: number) => void; clearCart: () => void; toast: (s: string) => void;
  reload: () => Promise<void>; user: { first_name: string; last_name: string };
};
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);
export const priceOf = (p: Product, pay: PayType) => (pay === "cash" ? p.price_cash : p.price_installment);
export const itemsText = (items: OrderItem[], lang: Lang = "uz") => items.map((i) => itemName(i, lang) + (i.qty > 1 ? ` × ${i.qty}` : "")).join("; ");

/** A phone's colour as a swatch with its name; nothing when the colour is not known. */
export function ColorTag({ c, lang = "uz" }: { c?: string; lang?: Lang }) {
  return isColor(c) ? <span className="col"><i style={{ background: COLORS[c][0] }} />{colorName(c, lang)}</span> : null;
}

export function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (c: Color) => void }) {
  return (
    <div className="field"><span>{label}</span><div className="cols">{(Object.keys(COLORS) as Color[]).map((c) =>
      <button key={c} aria-pressed={value === c} onClick={() => { buzz(); onChange(c); }}><ColorTag c={c} /></button>)}</div></div>
  );
}

/** The brand's usual countries first; the rest open on request. `null` means nothing is chosen yet, "" that it is not known. */
export function OriginPicker({ label, brand, value, onChange }: { label: string; brand: string; value: Origin | "" | null; onChange: (o: Origin | "") => void }) {
  const [all, setAll] = useState(false);
  const usual = originsOf(brand);
  const list = all ? [...usual, ...(Object.keys(ORIGINS) as Origin[]).filter((o) => !usual.includes(o))] : value && !usual.includes(value) ? [...usual, value] : usual;
  return (
    <div className="field"><span>{label}</span><div className="cols">
      {list.map((o) => <button key={o} aria-pressed={value === o} onClick={() => { buzz(); onChange(o); }}><span className="col">{originName(o)}</span></button>)}
      <button aria-pressed={value === ""} onClick={() => { buzz(); onChange(""); }}><span className="col">Bilmayman</span></button>
      {!all && <button onClick={() => { buzz(); setAll(true); }}><span className="col">Boshqa davlat…</span></button>}
    </div></div>
  );
}

export function useCopy() {
  const { toast, t } = useApp();
  return (text: string, done: string) => {
    buzz();
    // Telegram's in-app browsers do not all have the clipboard API.
    const old = () => {
      const a = document.createElement("textarea");
      a.value = text; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select();
      const ok = document.execCommand("copy"); a.remove(); toast(ok ? done : `${t.copyFail}: ${text}`);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast(done), old); else old();
  };
}

/** Shows Telegram's own back button while mounted. */
export function useBack(fn: () => void) {
  useEffect(() => {
    const b = wa()?.BackButton;
    if (!b) return;
    b.onClick(fn); b.show();
    return () => { b.offClick(fn); b.hide(); };
  }, [fn]);
}

const ART: Record<Category, React.ReactNode> = {
  phones: <><rect x="28" y="8" width="44" height="84" rx="9" fill="var(--art)" /><rect x="31.500" y="11.500" width="37" height="77" rx="6" fill="var(--acc)" /><circle cx="50" cy="17" r="2" fill="var(--art)" /><path d="M31.500 66 68.500 44v38.500a6 6 0 0 1-6 6h-25a6 6 0 0 1-6-6z" fill="var(--on)" opacity=".16" /></>,
  headphones: <><path d="M18 58V50a32 32 0 0 1 64 0v8" fill="none" stroke="var(--art)" strokeWidth="7" /><rect x="12" y="52" width="19" height="33" rx="9" fill="var(--acc)" /><rect x="69" y="52" width="19" height="33" rx="9" fill="var(--acc)" /></>,
  chargers: <><path d="M40 12v16M60 12v16" stroke="var(--art)" strokeWidth="6" strokeLinecap="round" /><rect x="26" y="26" width="48" height="42" rx="11" fill="var(--acc)" /><path d="M50 68v8c0 9 14 5 14 14" fill="none" stroke="var(--art)" strokeWidth="5" strokeLinecap="round" /><path d="m53 34-9 14h11l-7 12" fill="none" stroke="var(--on)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /></>,
  powerbanks: <><rect x="24" y="12" width="52" height="76" rx="12" fill="var(--art)" /><rect x="33" y="22" width="34" height="9" rx="4" fill="var(--ink)" opacity=".35" /><path d="M54 40 40 60h11l-5 16 15-21H50z" fill="var(--acc)" /></>,
  cases: <><rect x="25" y="8" width="50" height="84" rx="12" fill="var(--acc)" /><rect x="31" y="15" width="24" height="25" rx="8" fill="var(--art)" /><circle cx="39" cy="23" r="4" fill="var(--ink)" /><circle cx="47" cy="32" r="4" fill="var(--ink)" /><circle cx="50" cy="62" r="12" fill="none" stroke="var(--on)" strokeWidth="2.500" opacity=".5" /></>,
  watches: <><path d="M37 30 40 8h20l3 22M37 70l3 22h20l3-22" fill="var(--acc)" /><rect x="26" y="26" width="48" height="48" rx="14" fill="var(--art)" /><path d="M50 38v13l8 5" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" /></>,
};
export function Pic({ p, i = 0 }: { p?: Product; i?: number }) {
  return (
    <div className="pic">
      {p?.images[i] ? <img src={`/api/img/${p.images[i]}`} alt={p.name} loading="lazy" />
        : <svg viewBox="0 0 100 100" aria-hidden>{ART[p?.category ?? "phones"]}</svg>}
    </div>
  );
}

export function PlanCard({ total, day }: { total: number; day?: number }) {
  const { t, settings } = useApp();
  const p = plan(total);
  // With a day chosen, the real dates stand in for "1st month" and so on.
  const label = day ? dueDates(todayMoscow(), day, p.parts.length).map(dayText) : [t.month1, t.month2, t.month3];
  const m = (n: number) => money(n, settings.currency);
  return (
    <div className="card stack">
      <div className="plan" aria-hidden><i /><i /><i /><i /></div>
      <div className="lines">
        <div><span>{t.now} (50%)</span><span>{m(p.down)}</span></div>
        {p.parts.map((x, i) => <div key={i}><span>{label[i]}</span><span>{m(x)}</span></div>)}
      </div>
    </div>
  );
}

/** The day of the month on which every monthly payment falls. */
export function DayPicker({ label, value, onChange, error }: { label: string; value?: number; onChange: (n: number) => void; error?: string }) {
  const { t } = useApp();
  return (
    <div className={`field${error ? " err" : ""}`}>
      <span>{label}</span>
      <div className="days" role="group" aria-label={label}>{Array.from({ length: 31 }, (_, i) => i + 1).map((n) =>
        <button key={n} type="button" aria-pressed={value === n} onClick={() => { buzz(); onChange(n); }}>{n}</button>)}</div>
      {error && <em role="alert">{error}</em>}
      {!!value && value > 28 && <p className="mut xs">{t.payDayShort}</p>}
    </div>
  );
}

export const dayText = (s: string) => s.slice(0, 10).split("-").reverse().join(".");

export function PaySeg() {
  const { t, pay, setPay } = useApp();
  return (
    <div className="seg" role="group" aria-label={t.howPay}>
      <button aria-pressed={pay === "cash"} onClick={() => setPay("cash")}>{t.payCash}</button>
      <button aria-pressed={pay === "installment"} onClick={() => setPay("installment")}>{t.payInst}</button>
    </div>
  );
}

export function Field({ label, value, onChange, error, area, ...rest }: {
  label: string; value: string; onChange: (v: string) => void; error?: string; area?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const id = useId();
  return (
    <div className={`field${error ? " err" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {area ? <textarea id={id} value={value} maxLength={2000} onChange={(e) => onChange(e.target.value)} />
        : <input {...rest} id={id} value={value} aria-invalid={!!error} aria-describedby={error ? `${id}e` : undefined} onChange={(e) => onChange(e.target.value)} />}
      {error && <em id={`${id}e`}>{error}</em>}
    </div>
  );
}

/** One field that opens a list of choices below it and closes once one is picked. */
export function Picker<T extends string>({ label, placeholder, value, options, onChange, error }: {
  label: string; placeholder: string; value?: T; options: { id: T; name: string }[]; onChange: (v: T) => void; error?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.id === value);
  return (
    <div className={`field${error ? " err" : ""}`} onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); button.current?.focus(); } }}>
      <span id={`${id}l`}>{label}</span>
      <div className="picker">
        <button ref={button} type="button" id={`${id}b`} className="picker-top" aria-expanded={open} aria-controls={`${id}o`} aria-labelledby={`${id}l ${id}b`}
          aria-describedby={error ? `${id}e` : undefined} onClick={() => { buzz(); setOpen(!open); }}>
          <span className={current ? "" : "mut"}>{current?.name ?? placeholder}</span><ChevronDown size={20} aria-hidden />
        </button>
        {open && <div id={`${id}o`} className="picker-list" role="group" aria-labelledby={`${id}l`}>{options.map((o) =>
          <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => { buzz(); onChange(o.id); setOpen(false); button.current?.focus({ preventScroll: true }); }}>
            <span>{o.name}</span>{o.id === value && <Check size={18} aria-hidden />}
          </button>)}</div>}
      </div>
      {error && <em id={`${id}e`} role="alert">{error}</em>}
    </div>
  );
}

/** The shop's sign in a circle, with the name beside it. */
export const Logo = () => <><img src="/logo.webp" alt="" width={56} height={56} /><span className="logo"><i>x</i>mobail</span></>;

export function Empty({ icon, title, hint, action, onAction }: { icon: React.ReactNode; title: string; hint?: string; action?: string; onAction?: () => void }) {
  return <div className="empty">{icon}<h2>{title}</h2>{hint && <p className="mut sm">{hint}</p>}{action && <button className="btn" onClick={onAction}>{action}</button>}</div>;
}
