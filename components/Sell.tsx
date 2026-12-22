"use client";
import { useRef, useState } from "react";
import { dueDates, money, originName, split, todayMoscow, validPhone, type PayMethod, type Unit } from "@/lib/shared";
import { api, buzz, newId, send } from "@/lib/client";
import { LinkBox } from "./LinkBox";
import { ColorTag, DayPicker, dayText, Field, useApp } from "./ui";

const digits = (s: string) => s.replace(/\D/g, "").slice(0, 9);
const MONTH_CHOICES = [1, 2, 3, 4, 5, 6, 9, 12];

/** Closes the sale of one phone made in the shop itself: paid in full, or given on installments. */
export function SellForm({ unit, onDone, onCancel }: { unit: Unit; onDone: (link?: string) => void; onCancel: () => void }) {
  const { settings, toast } = useApp();
  const [kind, setKind] = useState<"sold" | "installment">("sold");
  const [typed, setPrice] = useState<string | null>(null), [down, setDown] = useState<string | null>(null);
  const [name, setName] = useState(""), [phone, setPhone] = useState(""), [months, setMonths] = useState(3);
  const [payDay, setPayDay] = useState<number>();
  const [method, setMethod] = useState<PayMethod>("cash");
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false);
  const requestId = useRef(newId());
  const inst = kind === "installment";
  // The price given in stock, until staff type another one.
  const price = typed ?? String((inst ? unit.price_installment : unit.price_cash) ?? "");
  const total = Number(price);
  // Half up front unless staff type something else.
  const first = down === null ? Math.ceil(total / 2) : Number(down);
  const bad = { price: !total, name: inst && !name.trim(), phone: inst && !validPhone(phone), down: inst && total > 0 && first >= total, day: inst && !payDay };
  const m = (n: number) => money(n, settings.currency);
  const parts = inst && total > 0 && !bad.down ? split(total - first, months) : null;

  const save = async () => {
    if (Object.values(bad).some(Boolean)) { setTried(true); buzz("bad"); return; }
    setBusy(true);
    try {
      const r = await send("/api/admin/sell", "POST", { request_id: requestId.current, unit_id: unit.id, kind, price: total, method, ...(inst ? { name, phone, months, down: first, pay_day: payDay } : {}) });
      buzz("ok"); toast(inst ? `${name.trim()} nomiga ${months} oyga yozildi` : "Sotildi deb belgilandi"); onDone(r.link);
    } catch (e) { toast((e as Error).message === "not_in_stock" ? "Bu telefon allaqachon sotilgan" : "Saqlanmadi, qayta urining"); setBusy(false); }
  };
  return (
    <div className="stack">
      <div className="seg">
        <button aria-pressed={!inst} onClick={() => setKind("sold")}>Sotildi</button>
        <button aria-pressed={inst} onClick={() => setKind("installment")}>Muddatliga berildi</button>
      </div>
      <Field label={`${inst ? "Umumiy narxi" : "Sotilgan narxi"}, ${settings.currency}`} inputMode="numeric" value={price} onChange={(s) => setPrice(digits(s))} error={tried && bad.price ? "Narxini yozing" : undefined} />
      {inst && <>
        <Field label="Kimga (ism va familiya)" value={name} maxLength={120} onChange={setName} error={tried && bad.name ? "Mijozning ismini yozing" : undefined} />
        <Field label="Mijozning telefoni" type="tel" inputMode="tel" placeholder="+" value={phone} onChange={setPhone} error={tried && bad.phone ? "Raqamni to'liq yozing" : undefined} />
        <div className="field"><span>Necha oyga</span><div className="picks">{MONTH_CHOICES.map((n) =>
          <button key={n} className="chip" aria-pressed={months === n} onClick={() => { buzz(); setMonths(n); }}>{n} oy</button>)}</div></div>
        <DayPicker label="Mijoz har oyning qaysi kuni to'laydi" value={payDay} onChange={setPayDay} error={tried && bad.day ? "Kunni tanlang" : undefined} />
        <Field label={`Hozir to'lagani, ${settings.currency}`} inputMode="numeric" value={down === null ? (total ? String(first) : "") : down} onChange={(s) => setDown(digits(s))} error={tried && bad.down ? "Umumiy narxdan kam bo'lsin" : undefined} />
      </>}
      {(!inst || first > 0) && <div className="seg" role="group" aria-label="To'lov usuli">
        <button aria-pressed={method === "cash"} onClick={() => setMethod("cash")}>Naqd</button>
        <button aria-pressed={method === "card"} onClick={() => setMethod("card")}>Karta</button>
      </div>}
      {parts && <p className="note i num">Qoldi: {m(total - first)}. {months} oy davomida oyiga {m(parts[0])}{parts[months - 1] !== parts[0] && `, oxirgi oyda ${m(parts[months - 1])}`}.</p>}
      {parts && payDay && <div className="lines sm">{dueDates(todayMoscow(), payDay, months).map((x, i) => <div key={x}><span>{dayText(x)}</span><span>{m(parts[i])}</span></div>)}</div>}
      <button className="btn" disabled={busy} onClick={save}>{busy ? "Saqlanmoqda…" : inst ? "Muddatli to'lovga berildi" : "Sotildi"}</button>
      <button className="btn alt" disabled={busy} onClick={onCancel}>Ortga</button>
    </div>
  );
}

export function Sell() {
  const [last, setLast] = useState("");
  const [found, setFound] = useState<Unit[]>();
  const [picked, setPicked] = useState<Unit>();
  const [fail, setFail] = useState(false);
  const current = useRef("");
  const [link, setLink] = useState("");
  const reset = () => { setLast(""); current.current = ""; setFound(undefined); setPicked(undefined); };
  const type = async (raw: string) => {
    const x = raw.replace(/\D/g, "").slice(0, 4);
    setLast(x); current.current = x; setFound(undefined); setPicked(undefined); setFail(false);
    if (x.length < 4) return;
    try {
      const list = await api<Unit[]>(`/api/admin/sell?last=${x}`);
      if (current.current !== x) return;
      setFound(list); if (list.length === 1) setPicked(list[0]);
    } catch { if (current.current === x) setFail(true); }
  };
  if (link) return <section className="card stack"><h2>Muddatli to'lov yozildi</h2><LinkBox link={link} /><button className="btn alt" onClick={() => setLink("")}>Tayyor</button></section>;
  return <>
    <section className="card stack">
      <h2>Do'kondan sotish</h2>
      <Field label="IMEI raqamining oxirgi 4 ta raqami" inputMode="numeric" autoComplete="off" placeholder="1234" value={last} onChange={type} />
      {fail && <p className="note" role="alert">Topilmadi, internetni tekshirib, qayta yozing.</p>}
      {found && !found.length && <p className="note" role="alert">Omborda bunday telefon yo'q. Raqamni tekshiring yoki admin uni omborga qo'shsin.</p>}
      {found && found.length > 1 && !picked && <p className="mut sm">Bir nechta telefon topildi, keraklisini tanlang.</p>}
    </section>
    {!picked && found && found.length > 1 && found.map((u) => (
      <button key={u.id} className="opt" onClick={() => { buzz(); setPicked(u); }}><UnitText u={u} /></button>
    ))}
    {picked && <section className="card stack"><UnitText u={picked} />
      <SellForm key={picked.id} unit={picked} onDone={(l) => { reset(); setLink(l ?? ""); }} onCancel={() => (found && found.length > 1 ? setPicked(undefined) : reset())} /></section>}
  </>;
}

export const UnitText = ({ u }: { u: Unit }) => <div><p className="b">{u.brand} {u.model}</p><ColorTag c={u.color} /><p className="mut xs num">{[u.condition === "used" && "B/u", originName(u.origin), u.note, `IMEI ${u.imei}`].filter(Boolean).join(" · ")}</p></div>;
