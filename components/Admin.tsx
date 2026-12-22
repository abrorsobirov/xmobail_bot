"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { BRANDS, CATEGORIES, itemName, METHOD, money, MONTHS, plan, sectionOf, SECTIONS, STATUSES, type Category, type Color, type Condition, type Order, type Origin, type PayMethod, type Product, type Settings, type Status, validImei } from "@/lib/shared";
import { api, buzz, send } from "@/lib/client";
import { ColorPicker, dayText, Field, itemsText, OriginPicker, Pic, useApp, useBack } from "./ui";
import { when } from "./Orders";
import { LinkBox } from "./LinkBox";
import { AddPhone } from "./AddPhone";
import { Photos } from "./Photos";
import { Sell } from "./Sell";
import { Daily, Stock } from "./Stock";

// The staff screens are in Uzbek only.
const ERR: Record<string, string> = {
  password: "Parol noto'g'ri.", too_many: "Ko'p marta xato kiritildi. 15 daqiqadan keyin urinib ko'ring.", short: "Parol kamida 6 ta belgidan iborat bo'lsin.",
  same: "Admin va kassir paroli har xil bo'lsin.", net: "Internet aloqasi yo'q.",
};
const why = (e: unknown) => ERR[(e as Error).message] ?? "Bajarilmadi, qayta urining.";
type Role = "admin" | "cashier";

function Passwords({ first, onDone }: { first: boolean; onDone: () => void }) {
  const [a, setA] = useState(""), [c, setC] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const save = async () => {
    if (first ? !a || !c : !a && !c) return setErr(first ? "Ikkala parolni ham yozing." : "O'zgartirmoqchi bo'lgan parolni yozing.");
    setBusy(true); setErr("");
    try { await send("/api/panel", "POST", { action: "set", admin: a, cashier: c }); buzz("ok"); setA(""); setC(""); onDone(); } catch (e) { setErr(why(e)); }
    setBusy(false);
  };
  return <div className="stack">
    <Field label={first ? "Admin paroli" : "Yangi admin paroli"} autoComplete="new-password" value={a} maxLength={100} onChange={setA} />
    <Field label={first ? "Kassir paroli" : "Yangi kassir paroli"} autoComplete="new-password" value={c} maxLength={100} onChange={setC} />
    <p className="mut sm">Kamida 6 ta belgi. {first ? "Kassir buyurtma va qarzlarni ko'radi, telefon sotadi va do'konga tovar qo'yadi." : "Bo'sh qoldirilgan parol o'zgarmaydi. Parol almashsa, eski parol bilan kirganlar chiqarib yuboriladi."}</p>
    {err && <p className="note" role="alert">{err}</p>}
    <button className="btn" disabled={busy} onClick={save}>Parolni saqlash</button>
  </div>;
}

export function Admin({ onDeep }: { onDeep: (v: boolean) => void }) {
  const [gate, setGate] = useState<{ role: Role | null; setup: boolean }>();
  const [fail, setFail] = useState(false);
  const [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = useCallback(() => { setFail(false); api("/api/panel").then(setGate, () => setFail(true)); }, []);
  useEffect(load, [load]);
  if (fail) return <button className="btn alt" onClick={load}>Yuklanmadi. Qayta urinish</button>;
  if (!gate) return <div className="sk" style={{ height: 220 }} />;
  if (gate.role) return <Panel role={gate.role} onDeep={onDeep} onOut={() => { setPw(""); setErr(""); load(); }} />;
  if (gate.setup) return <div className="stack l"><div><h1>Parollarni o'rnating</h1><p className="mut">Bu parollar bilan admin va kassir Boshqaruv bo'limiga kiradi.</p></div><Passwords first onDone={load} /></div>;
  const login = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { const r = await send("/api/panel", "POST", { action: "login", password: pw }); buzz("ok"); setGate({ role: r.role, setup: false }); } catch (x) { buzz("bad"); setErr(why(x)); }
    setBusy(false);
  };
  return (
    <form className="stack" onSubmit={login}>
      <h1>Boshqaruvga kirish</h1>
      <Field label="Admin yoki kassir paroli" type="password" autoComplete="current-password" value={pw} onChange={setPw} />
      {err && <p className="note" role="alert">{err}</p>}
      <button className="btn" disabled={busy || !pw}>Kirish</button>
    </form>
  );
}

const TABS = { orders: "Buyurtmalar", sell: "Sotish", debts: "Qarzlar", stock: "Ombor", daily: "Hisobot", products: "Do'kon mahsulotlari", settings: "Sozlamalar" };
type Tab = keyof typeof TABS;

function Panel({ role, onDeep, onOut }: { role: Role; onDeep: (v: boolean) => void; onOut: () => void }) {
  const { products, settings, reload, toast } = useApp();
  const [tab, setTab] = useState<Tab>("orders");
  const [edit, setEdit] = useState<Product | "new" | null>(null);
  const close = useCallback(() => { setEdit(null); onDeep(false); }, [onDeep]);
  const open = (p: Product | "new") => { buzz(); setEdit(p); onDeep(true); window.scrollTo(0, 0); };
  const [sure, setSure] = useState(false);
  const out = async () => { try { await send("/api/panel", "POST", { action: "logout" }); buzz("ok"); onOut(); } catch { toast("Chiqilmadi, qayta urining"); } };
  if (edit === "new") return <NewProduct onClose={close} />;
  if (edit) return <Editor p={edit} canDelete={role === "admin"} onClose={close} />;
  const dropSamples = async () => {
    if (!sure) return setSure(true);
    try { await api("/api/admin/products?samples=1", { method: "DELETE" }); await reload(); toast("Namunalar o'chirildi"); } catch { toast("O'chirilmadi, qayta urining"); }
    setSure(false);
  };
  const tabs = (Object.keys(TABS) as Tab[]).filter((k) => role === "admin" || ["orders", "sell", "debts", "products"].includes(k));
  return (
    <div className="stack">
      <div className="row between"><h1>Boshqaruv</h1><div className="row" style={{ gap: 8 }}><span className="tag">{role === "admin" ? "Admin" : "Kassir"}</span><button className="lang" onClick={out}>Chiqish</button></div></div>
      <div className="picks">{tabs.map((k) => <button key={k} className="chip" aria-pressed={tab === k} onClick={() => { buzz(); setTab(k); }}>{TABS[k]}</button>)}</div>
      {tab === "orders" && <AdminOrders key="o" />}
      {tab === "sell" && <Sell />}
      {tab === "debts" && <AdminOrders key="d" debts />}
      {tab === "stock" && <Stock />}
      {tab === "daily" && <Daily />}
      {tab === "products" && <>
        <button className="btn" onClick={() => open("new")}><Plus size={20} />Mahsulot qo'shish</button>
        {role === "admin" && products.some((p) => p.is_sample) && <div className="note i stack">
          <span>Do'konda namunaviy mahsulotlar turibdi. O'zingiznikini qo'shgach, ularni o'chiring.</span>
          <button className="btn bad s" onClick={dropSamples}>{sure ? "Ha, hamma namunani o'chirish" : "Namunalarni o'chirish"}</button></div>}
        {products.map((p) => (
          <button key={p.id} className="card item" style={{ textAlign: "left", width: "100%" }} onClick={() => open(p)}>
            <Pic p={p} />
            <span style={{ flex: 1, minWidth: 0 }}><span className="b sm">{itemName(p)}</span><br />
              <span className="mut xs num">Naqd: {money(p.price_cash, settings.currency)}<br />Muddatli: {money(p.price_installment, settings.currency)}</span>
              {(!p.in_stock || p.is_sample || sectionOf(p) === "used") && <><br /><span className="xs" style={{ color: "var(--acc-ink)" }}>{[sectionOf(p) === "used" && "B/u", p.is_sample && "Namuna", !p.in_stock && "Sotuvda yo'q"].filter(Boolean).join(", ")}</span></>}</span>
          </button>
        ))}
      </>}
      {tab === "settings" && <><SettingsForm /><h2 style={{ marginTop: 16 }}>Parollarni almashtirish</h2><Passwords first={false} onDone={() => toast("Parol almashtirildi")} /></>}
    </div>
  );
}

/** Ties a phone from stock to an order that was handed over. */
function ImeiBox({ o, onDone }: { o: Order; onDone: () => void }) {
  const { toast } = useApp();
  const [imei, setImei] = useState(""), [err, setErr] = useState("");
  const save = async () => {
    if (!validImei(imei)) return setErr("IMEI xato yozilgan, 15 ta raqamni tekshiring.");
    try { await send("/api/admin/orders", "PATCH", { id: o.id, action: "imei", imei }); buzz("ok"); toast("Telefon ombordan chiqarildi"); setImei(""); setErr(""); onDone(); }
    catch (e) { setErr((e as Error).message === "not_in_stock" ? "Bu IMEI omborda yo'q yoki allaqachon sotilgan." : "Saqlanmadi, qayta urining."); }
  };
  return <div className="stack">
    {!!o.imeis?.length && <p className="mut sm num">Berilgan telefon: {o.imeis.map((x) => `IMEI ${x}`).join(", ")}</p>}
    {(o.imeis?.length ?? 0) < o.items.reduce((s, i) => s + i.qty, 0) && <><Field label="Berilgan telefonning IMEI raqami" inputMode="numeric" value={imei} onChange={(s) => { setImei(s.replace(/\D/g, "").slice(0, 15)); setErr(""); }} error={err || undefined} />
    <button className="btn s alt" disabled={!imei} onClick={save}>Ombordan chiqarish</button></>}
  </div>;
}

type Act = { action: string; method?: PayMethod; label: string; tone?: "bad" | "alt"; ask?: boolean };
const NEXT = (o: Order): Act[] => o.status === "new" ? [{ action: "approve", label: "Rozilik" }, { action: "reject", label: "Rad etish", tone: "bad", ask: true }]
  : o.status === "confirmed" && o.pay_type === "installment" ? [{ action: "down", method: "cash", label: "50% naqd olindi" }, { action: "down", method: "card", label: "50% karta orqali" }, ...(o.down_claimed ? [] : [{ action: "down", method: "sbp" as const, label: "50% SBP orqali" }]), { action: "reject", label: "Bekor qilish", tone: "bad", ask: true }]
  : o.status === "confirmed" ? [{ action: "deliver", label: "Topshirildi" }, { action: "reject", label: "Bekor qilish", tone: "bad", ask: true }]
  : o.status === "cancelled" ? [{ action: "reopen", label: "Qayta ochish", tone: "alt" }] : [];
const AMINA: Record<string, string> = { match: "Ism mos", differ: "Ism mos kelmadi", unread: "O'qib bo'lmadi" };
const fullName = (o: Order) => [o.details.last_name, o.details.first_name, o.details.middle_name].filter(Boolean).join(" ");
const monthsOf = (o: Order) => o.payments.filter((p) => p.n > 0).length || MONTHS;
const shop = (o: Order) => o.details.source === "shop";
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });

function AdminOrders({ debts = false }: { debts?: boolean }) {
  const { t, settings, toast } = useApp();
  const [list, setList] = useState<Order[]>();
  const [fail, setFail] = useState(false);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [busy, setBusy] = useState(0);
  const [sure, setSure] = useState("");
  const [linking, setLinking] = useState(0);
  const load = useCallback(() => { setFail(false); return api<Order[]>("/api/admin/orders").then(setList, () => setFail(true)); }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (o: Order, body: object, ask: string) => {
    if (ask && sure !== ask) return setSure(ask);
    setSure(""); setBusy(o.id);
    try {
      const r = await send("/api/admin/orders", "PATCH", { id: o.id, ...body });
      await load();
      buzz("ok"); toast(!r.changed ? "Bu bosqich allaqachon bajarilgan" : r.notified ? "Saqlandi, mijozga xabar yuborildi" : o.link ? "Saqlandi" : "Saqlandi. Mijozga bot xabari bormadi");
    } catch { toast("Saqlanmadi, qayta urining"); }
    setBusy(0);
  };
  if (fail) return <button className="btn alt" onClick={load}>Yuklanmadi. Qayta urinish</button>;
  if (!list) return <div className="sk" style={{ height: 180 }} />;
  const m = (n: number) => money(n, settings.currency);
  const tel = (s: string) => <a className="tel" href={`tel:${s.replace(/[^+\d]/g, "")}`}>{s}</a>;

  if (debts) {
    const active = list.filter((o) => o.status === "active").map((o) => ({ o, next: o.payments.find((p) => !p.paid_at)! }))
      .sort((a, b) => a.next.due.localeCompare(b.next.due));
    if (!active.length) return <p className="card mut">Hozircha qarzdor yo'q. 50% to'lov olinganini belgilasangiz, qolgan summa mijoz nomiga shu yerga yoziladi.</p>;
    const left = (o: Order) => o.payments.reduce((s, p) => s + (p.paid_at ? 0 : p.amount), 0);
    return <>
      <div className="card row between"><span className="b">Jami qarz</span><span className="big">{m(active.reduce((s, x) => s + left(x.o), 0))}</span></div>
      {active.map(({ o, next }) => {
        const late = next.due < today();
        return (
          <article key={o.id} className="card stack">
            <div className="row between"><h2>{fullName(o)}</h2>{late && <span className="tag cancelled">Kechikdi</span>}</div>
            <p className="mut sm">№{o.id} · {itemsText(o.items)}</p>
            <div className="lines sm">
              <div><span>Telefon</span>{tel(o.details.phone)}</div>
              {o.details.pay_day && <div><span>To'lov kuni</span><span>har oyning {o.details.pay_day}-sanasi</span></div>}
              {o.payments.map((p) => <div key={p.n}><span>{p.n ? dayText(p.due) : "Boshlang'ich to'lov"}</span>
                <span style={{ color: p.paid_at ? "var(--ok)" : p === next && late ? "var(--bad)" : undefined }}>{m(p.amount)}{p.paid_at && ` · ${METHOD[p.method ?? "cash"]}`}</span></div>)}
              <div><span>Qoldi</span><span>{m(left(o))}</span></div>
            </div>
            {next.claimed && <div className="note i stack">
              <span>Mijoz SBP orqali {m(next.amount)} to'ladim dedi. Bank ilovasini tekshiring.</span>
              <div className="two"><button className="btn s" disabled={busy === o.id} onClick={() => run(o, { action: "month", n: next.n, method: "sbp" }, "")}>Pul keldi</button>
                <button className="btn s bad" disabled={busy === o.id} onClick={() => run(o, { action: "nopay", n: next.n }, "")}>Pul kelmadi</button></div></div>}
            <div className="two">{(["cash", "card", ...(next.claimed ? [] : ["sbp" as const])] as const).map((method) => {
              const key = `${o.id}:${next.n}:${method}`;
              return <button key={method} className={`btn s${method === "cash" ? "" : " alt"}${method === "sbp" ? " wide" : ""}`} disabled={busy === o.id} onClick={() => run(o, { action: "month", n: next.n, method }, key)}>
                {sure === key ? `${m(next.amount)}, aniqmi?` : `${next.n}-oy ${METHOD[method]} olindi`}</button>;
            })}</div>
            {o.link && (linking === o.id ? <LinkBox link={o.link} /> : <button className="btn s alt" onClick={() => { buzz(); setLinking(o.id); }}>Mijozni botga ulash</button>)}
          </article>
        );
      })}
    </>;
  }

  if (!list.length) return <p className="card mut">Hali buyurtma yo'q. Yangisi kelganda botdan xabar olasiz.</p>;
  const shown = list.filter((o) => filter === "all" || o.status === filter).sort((a, b) => b.id - a.id);
  return <>
    <div className="chips">{(["all", ...STATUSES] as const).map((s) =>
      <button key={s} className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>{s === "all" ? t.all : t[`st_${s}`]} {list.filter((o) => s === "all" || o.status === s).length}</button>)}</div>
    {!shown.length && <p className="card mut">Bu holatda buyurtma yo'q.</p>}
    {shown.map((o) => {
      const d = o.details;
      return (
        <article key={o.id} className="card stack">
          <div className="row between"><h2 className="num">№{o.id}</h2><span className={`tag ${o.status}`}>{t[`st_${o.status}`]}</span></div>
          <p className="sm">{itemsText(o.items)}</p>
          <div className="lines sm">
            <div><span>{o.pay_type === "cash" ? "Naqd" : `Muddatli, ${monthsOf(o)} oy`}</span><span>{m(o.total)}</span></div>
            {o.pay_type === "installment" && !shop(o) && <div><span>Hozir / oyiga</span><span>{m(plan(o.total).down)} / {m(plan(o.total).monthly)}</span></div>}
            {d.pay_day && <div><span>To'lov kuni</span><span>har oyning {d.pay_day}-sanasi</span></div>}
            <div><span>Mijoz</span><span>{fullName(o)}</span></div>
            <div><span>Telefon</span>{tel(d.phone)}</div>
            {d.extra_phone && <div><span>{d.extra_name}</span>{tel(d.extra_phone)}</div>}
            {d.uz_phone && <div><span>{d.uz_name} (O'zb.)</span>{tel(d.uz_phone)}</div>}
            {d.amina && <div><span>Amina</span><span style={{ color: d.amina === "match" ? "var(--ok)" : "var(--bad)" }}>{AMINA[d.amina]}</span></div>}
            <div><span>Olish</span><span>{shop(o) ? "Do'kondan olgan" : d.delivery === "delivery" ? d.address : "Olib ketadi"}</span></div>
            {d.comment && <div><span>Izoh</span><span>{d.comment}</span></div>}
            {o.tg_username && <div><span>Telegram</span><a className="tel" href={`https://t.me/${o.tg_username}`}>@{o.tg_username}</a></div>}
            <div><span>Vaqti</span><span>{when(o.created_at)}</span></div>
          </div>
          {(o.status === "active" || o.status === "done") && <ImeiBox key={o.imeis?.length} o={o} onDone={load} />}
          {o.down_claimed && <div className="note i stack">
            <span>Mijoz SBP orqali {m(plan(o.total).down)} to'ladim dedi, cheki botga keldi. Bank ilovasini tekshiring.</span>
            <div className="two"><button className="btn s" disabled={busy === o.id} onClick={() => run(o, { action: "month", n: 0, method: "sbp" }, "")}>Pul keldi</button>
              <button className="btn s bad" disabled={busy === o.id} onClick={() => run(o, { action: "nopay", n: 0 }, "")}>Pul kelmadi</button></div></div>}
          {o.status === "confirmed" && o.pay_type === "installment" && !settings.sbp && <p className="note">Mijozga SBP tugmasi chiqmayapti: Sozlamalar bo'limida SBP raqami yozilmagan. Uni admin yozadi.</p>}
          {!!NEXT(o).length && <div className="two">{NEXT(o).map((x) => {
            const key = x.ask ? `${o.id}:${x.action}` : "";
            return <button key={x.label} className={`btn s ${x.tone ?? ""}`} disabled={busy === o.id} onClick={() => run(o, { action: x.action, method: x.method }, key)}>{key && sure === key ? "Aniqmi? Ha" : x.label}</button>;
          })}</div>}
        </article>
      );
    })}
  </>;
}

/** Phones always come in by IMEI, so the stock and the shop never differ. */
function NewProduct({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<"phone" | "accessory">("phone");
  useBack(onClose);
  const top = <>
    <div className="row"><button className="icon" onClick={onClose} aria-label="Orqaga"><ArrowLeft size={21} /></button><h1>Yangi mahsulot</h1></div>
    <div className="seg"><button aria-pressed={kind === "phone"} onClick={() => setKind("phone")}>Telefon</button><button aria-pressed={kind === "accessory"} onClick={() => setKind("accessory")}>Aksessuar</button></div>
  </>;
  return kind === "phone" ? <div className="stack l">{top}<AddPhone onAdded={onClose} /></div> : <Editor p={null} top={top} onClose={onClose} />;
}

function Editor({ p, top, canDelete, onClose }: { p: Product | null; top?: React.ReactNode; canDelete?: boolean; onClose: () => void }) {
  const { settings, reload, toast, t } = useApp();
  const [v, setV] = useState({ name: p?.name ?? "", description: p?.description ?? "", cash: p ? String(p.price_cash) : "", inst: p ? String(p.price_installment) : "", category: (p?.category ?? "headphones") as Category, brand: p?.brand || "Samsung", color: (p?.color ?? "") as Color | "", origin: (p?.origin ?? "") as Origin | "", condition: (p?.condition ?? "new") as Condition, in_stock: p?.in_stock ?? true });
  const [images, setImages] = useState<number[]>(p?.images ?? []);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [tried, setTried] = useState(false);
  const [sure, setSure] = useState(false);
  useBack(onClose);
  const cash = Number(v.cash), inst = Number(v.inst);
  const bad = { name: !v.name.trim(), cash: !cash, inst: !inst };
  const digits = (s: string) => s.replace(/\D/g, "").slice(0, 9);
  const save = async () => {
    if (bad.name || bad.cash || bad.inst) { setTried(true); buzz("bad"); return; }
    setBusy(true);
    try {
      await send("/api/admin/products", "POST", { id: p?.id, name: v.name, description: v.description, category: v.category, brand: v.brand, color: v.color, origin: v.origin, condition: v.condition, in_stock: v.in_stock, price_cash: cash, price_installment: inst, images });
      await reload(); buzz("ok"); toast("Saqlandi"); onClose();
    } catch { toast("Saqlanmadi, qayta urining"); setBusy(false); }
  };
  const del = async () => {
    if (!sure) return setSure(true);
    try { await api(`/api/admin/products?id=${p!.id}`, { method: "DELETE" }); await reload(); toast("Mahsulot o'chirildi"); onClose(); } catch { toast("O'chirilmadi, qayta urining"); }
  };
  return (
    <div className="stack l">
      {top ?? <div className="row"><button className="icon" onClick={onClose} aria-label="Orqaga"><ArrowLeft size={21} /></button><h1>Mahsulotni tahrirlash</h1></div>}
      <div className="stack">
        <Photos label="Rasmlar (6 tagacha)" images={images} onChange={setImages} onBusy={setUp} />
        <Field label="Nomi" value={v.name} maxLength={120} placeholder={v.category === "phones" ? "iPhone 15 128 GB" : "Silikon g'ilof, iPhone 15"} onChange={(name) => setV({ ...v, name })} error={tried && bad.name ? "Nomini yozing" : undefined} />
        {p && <div className="field"><span>Bo'lim</span><div className="seg">{SECTIONS.map((x) => <button key={x} aria-pressed={sectionOf(v) === x}
          onClick={() => setV(x === "accessories" ? { ...v, category: v.category === "phones" ? "headphones" : v.category } : { ...v, category: "phones", condition: x })}>{x === "new" ? "Yangi telefon" : x === "used" ? "B/u telefon" : "Aksessuar"}</button>)}</div></div>}
        {v.category === "phones"
          ? <label className="field"><span>Marka</span><select value={v.brand} onChange={(e) => setV({ ...v, brand: e.target.value })}>{BRANDS.map((b) => <option key={b} value={b}>{b === "Other" ? t.Other : b}</option>)}</select></label>
          : <label className="field"><span>Aksessuar turi</span><select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as Category })}>{CATEGORIES.filter((c) => c !== "phones").map((c) => <option key={c} value={c}>{t[c]}</option>)}</select></label>}
        {v.category === "phones" && <><ColorPicker label="Rangi" value={v.color} onChange={(color) => setV({ ...v, color })} />
          <OriginPicker label="Qayerda ishlab chiqarilgan?" brand={v.brand} value={v.origin} onChange={(origin) => setV({ ...v, origin })} /></>}
        <div className="two">
          <Field label={`Naqd narxi, ${settings.currency}`} inputMode="numeric" value={v.cash} onChange={(s) => setV({ ...v, cash: digits(s) })} error={tried && bad.cash ? "Narxini yozing" : undefined} />
          <Field label={`Muddatli, ${settings.currency}`} inputMode="numeric" value={v.inst} onChange={(s) => setV({ ...v, inst: digits(s) })} error={tried && bad.inst ? "Narxini yozing" : undefined} />
        </div>
        {inst > 0 && <p className="mut sm num">Mijoz hozir {money(plan(inst).down, settings.currency)}, keyin 3 oy davomida {money(plan(inst).monthly, settings.currency)} to'laydi.</p>}
        {(sectionOf(v) === "used" || p?.description) && <Field label="Tavsif" area value={v.description} onChange={(description) => setV({ ...v, description })} />}
        <label className="check card" style={{ alignItems: "center" }}><input type="checkbox" checked={v.in_stock} onChange={(e) => setV({ ...v, in_stock: e.target.checked })} /><span className="b">Sotuvda bor</span></label>
        {p && canDelete && <button className="btn bad" onClick={del}>{sure ? "Ha, butunlay o'chirish" : "Mahsulotni o'chirish"}</button>}
      </div>
      <div className="bar"><div><button className="btn" disabled={busy || up} onClick={save}>{busy ? "Saqlanmoqda…" : "Saqlash"}</button></div></div>
    </div>
  );
}

function SettingsForm() {
  const { reload, toast } = useApp();
  const [s, setS] = useState<Settings>();
  const [fail, setFail] = useState(false);
  const load = useCallback(() => { setFail(false); api<Settings>("/api/admin/settings").then(setS, () => setFail(true)); }, []);
  useEffect(load, [load]);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await send("/api/admin/settings", "PUT", s); await reload(); buzz("ok"); toast("Sozlamalar saqlandi"); }
    catch (e) { buzz("bad"); toast((e as Error).message === "sbp" ? "SBP uchun telefon, bank va ismni to'liq yozing" : "Saqlanmadi, qayta urining"); }
    setBusy(false);
  };
  if (fail) return <button className="btn alt" onClick={load}>Yuklanmadi. Qayta urinish</button>;
  if (!s) return <div className="sk" style={{ height: 320 }} />;
  return (
    <div className="stack">
      <div className="field"><span>Valyuta</span><div className="seg">{["₽", "so'm", "$"].map((c) => <button key={c} aria-pressed={s.currency === c} onClick={() => setS({ ...s, currency: c })}>{c}</button>)}</div></div>
      <Field label="Do'kon telefoni" type="tel" value={s.phone} onChange={(phone) => setS({ ...s, phone })} />
      <Field label="Olib ketish manzili" value={s.pickup_address} onChange={(pickup_address) => setS({ ...s, pickup_address })} />
      <label className="check card" style={{ alignItems: "center" }}><input type="checkbox" checked={s.delivery} onChange={(e) => setS({ ...s, delivery: e.target.checked })} /><span className="b">Yetkazib berish bor</span></label>
      <h2 style={{ marginTop: 8 }}>SBP orqali oylik to'lov</h2>
      <p className="mut sm">Mijozlar oylik to'lovni shu raqamga o'tkazadi. Raqam bo'sh tursa, mijozga SBP tugmasi ko'rinmaydi.</p>
      <Field label="SBP ulangan telefon raqami" type="tel" placeholder="+7" value={s.sbp_phone} maxLength={40} onChange={(sbp_phone) => setS({ ...s, sbp_phone })} />
      <Field label="Qaysi bank" placeholder="Sberbank" value={s.sbp_bank} maxLength={60} onChange={(sbp_bank) => setS({ ...s, sbp_bank })} />
      <Field label="Kimning nomiga (mijoz bankda ko'radigan ism)" placeholder="Ali V." value={s.sbp_name} maxLength={80} onChange={(sbp_name) => setS({ ...s, sbp_name })} />
      <button className="btn" disabled={busy} onClick={save}>{busy ? "Saqlanmoqda…" : "Saqlash"}</button>
    </div>
  );
}
