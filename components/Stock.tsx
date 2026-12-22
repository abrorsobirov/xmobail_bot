"use client";
import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { colorName, money, originName, type Report, type Unit } from "@/lib/shared";
import { api } from "@/lib/client";
import { dayText, useApp } from "./ui";
import { AddPhone } from "./AddPhone";
import { SellForm, UnitText } from "./Sell";

export function Stock() {
  const { settings, toast, reload } = useApp();
  const [list, setList] = useState<Unit[]>();
  const [fail, setFail] = useState(false);
  const [q, setQ] = useState("");
  const [sell, setSell] = useState<number | null>(null);
  const [sure, setSure] = useState(0);
  const load = useCallback(() => { setFail(false); return api<Unit[]>("/api/admin/units").then(setList, () => setFail(true)); }, []);
  useEffect(() => { load(); }, [load]);

  const drop = async (u: Unit) => {
    if (sure !== u.id) return setSure(u.id);
    try { await api(`/api/admin/units?id=${u.id}`, { method: "DELETE" }); toast("Ombordan o'chirildi"); await load(); reload().catch(() => {}); } catch { toast("O'chirilmadi, qayta urining"); }
    setSure(0);
  };
  const shown = list?.filter((u) => `${u.brand} ${u.model} ${colorName(u.color)} ${originName(u.origin)} ${u.note} ${u.imei}`.toLowerCase().includes(q.trim().toLowerCase()));

  return <>
    <AddPhone onAdded={load} />
    {fail ? <button className="btn alt" onClick={load}>Yuklanmadi. Qayta urinish</button> : !list || !shown ? <div className="sk" style={{ height: 160 }} /> : <>
      <div className="card row between"><span className="b">Omborda</span><span className="big">{list.length} ta</span></div>
      {!list.length && <p className="card mut">Ombor bo'sh. Birinchi telefonning IMEI raqamini yuqorida kiriting.</p>}
      {list.length > 5 && <input type="search" placeholder="Model yoki IMEI bo'yicha qidirish" aria-label="Ombordan qidirish" value={q} onChange={(e) => setQ(e.target.value)} />}
      {shown.slice(0, 100).map((u) => (
        <article key={u.id} className="card stack">
          <UnitText u={u} />
          {u.price_cash && u.price_installment && <p className="sm num">Naqd: {money(u.price_cash, settings.currency)} · Muddatli: {money(u.price_installment, settings.currency)}</p>}
          {sell === u.id ? <SellForm unit={u} onDone={() => { setSell(null); load(); reload().catch(() => {}); }} onCancel={() => setSell(null)} />
            : <div className="two"><button className="btn s" onClick={() => setSell(u.id)}>Sotish</button>
              <button className="btn s bad" onClick={() => drop(u)}>{sure === u.id ? "Aniqmi? Ha" : "O'chirish"}</button></div>}
        </article>
      ))}
      {shown.length > 100 && <p className="mut sm">Birinchi 100 tasi ko'rsatildi. Qolganini qidiruv orqali toping.</p>}
    </>}
  </>;
}

const moscowDay = (shift = 0) => new Date(Date.now() + shift * 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });

export function Daily() {
  const { settings } = useApp();
  const [shift, setShift] = useState(0);
  const [r, setR] = useState<Report>();
  const [fail, setFail] = useState(false);
  const date = moscowDay(shift);
  const load = useCallback(() => {
    let dead = false;
    setR(undefined); setFail(false);
    api<Report>(`/api/admin/report?date=${date}`).then((x) => { if (!dead) setR(x); }, () => { if (!dead) setFail(true); });
    return () => { dead = true; };
  }, [date]);
  useEffect(() => load(), [load]);
  const m = (n: number) => money(n, settings.currency);
  const sum = (l: { n: number }[]) => l.reduce((s, x) => s + x.n, 0);
  const box = (title: string, l: { name: string; n: number }[], none: string) => (
    <section className="card stack"><div className="row between"><h2>{title}</h2><span className="big">{sum(l)} ta</span></div>
      {l.length ? <div className="lines sm">{l.map((x) => <div key={x.name}><span>{x.name}</span><span>{x.n}</span></div>)}</div> : <p className="mut sm">{none}</p>}</section>
  );
  return <>
    <div className="row between">
      <button className="icon" aria-label="Oldingi kun" onClick={() => setShift(shift - 1)}><ChevronLeft size={21} /></button>
      <h2 className="num">{shift === 0 ? "Bugun, " : ""}{dayText(date)}</h2>
      <button className="icon" aria-label="Keyingi kun" disabled={shift === 0} style={{ opacity: shift ? 1 : 0.4 }} onClick={() => setShift(shift + 1)}><ChevronRight size={21} /></button>
    </div>
    {fail ? <button className="btn alt" onClick={load}>Yuklanmadi. Qayta urinish</button> : !r ? <div className="sk" style={{ height: 260 }} /> : <>
      <section className="card stack"><div className="row between"><h2>Tushum</h2><span className="big">{m(r.cash + r.card + r.sbp)}</span></div>
        <div className="lines sm"><div><span>Naqd</span><span>{m(r.cash)}</span></div><div><span>Karta orqali</span><span>{m(r.card)}</span></div><div><span>SBP orqali</span><span>{m(r.sbp)}</span></div></div></section>
      {box("Sotilgan telefonlar", r.sold, "Bu kuni ombordan telefon sotilmagan.")}
      {box("Hozir omborda", r.stock, "Ombor bo'sh.")}
      <section className="card lines sm">
        <div><span>Yangi buyurtma va ariza</span><span>{r.orders_new}</span></div>
        <div><span>Topshirilgan buyurtma</span><span>{r.orders_sold}</span></div>
        <div><span>Mijozlarning hozirgi qarzi</span><span>{m(r.debt)}</span></div>
        <div><span>To'lovi kechikkanlar</span><span style={{ color: r.late ? "var(--bad)" : undefined }}>{r.late}</span></div>
      </section>
    </>}
  </>;
}
