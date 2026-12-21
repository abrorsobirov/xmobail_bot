"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import { money, validImei, type PayMethod, type Report, type Unit } from "@/lib/shared";
import { api, buzz, send } from "@/lib/client";
import { dayText, Field, useApp } from "./ui";

const EMPTY = { imei: "", brand: "", model: "", note: "" };

export function Stock() {
  const { settings, toast } = useApp();
  const [list, setList] = useState<Unit[]>();
  const [fail, setFail] = useState(false);
  const [v, setV] = useState(EMPTY);
  const [found, setFound] = useState<"" | "busy" | "yes" | "no">("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState("");
  const [sell, setSell] = useState<number | null>(null);
  const [price, setPrice] = useState("");
  const [sure, setSure] = useState(0);
  const current = useRef("");
  const imeiBox = useRef<HTMLDivElement>(null);
  const load = useCallback(() => { setFail(false); return api<Unit[]>("/api/admin/units").then(setList, () => setFail(true)); }, []);
  useEffect(() => { load(); }, [load]);

  const typeImei = async (raw: string) => {
    const imei = raw.replace(/\D/g, "").slice(0, 15);
    current.current = imei; setErr(""); setFound("");
    setV((x) => ({ ...x, imei, brand: "", model: "" }));
    if (imei.length < 15) return;
    if (!validImei(imei)) return setErr("IMEI xato yozilgan. Telefonda *#06# terib, raqamni solishtiring.");
    setFound("busy");
    const r = await api<{ brand?: string; model?: string }>(`/api/admin/units?imei=${imei}`).catch(() => ({}) as { brand?: string; model?: string });
    if (current.current !== imei) return;
    setFound(r.model ? "yes" : "no");
    setV((x) => ({ ...x, brand: r.brand ?? "", model: r.model ?? "" }));
  };
  const add = async () => {
    if (!validImei(v.imei)) return setErr("IMEI 15 ta raqamdan iborat. Telefonda *#06# terib ko'ring.");
    if (!v.brand.trim() || !v.model.trim()) return setErr("Marka va modelni yozing.");
    setSaving(true); setErr("");
    try {
      await send("/api/admin/units", "POST", v);
      buzz("ok"); toast(`${v.brand} ${v.model} omborga qo'shildi`);
      current.current = ""; setV(EMPTY); setFound(""); await load();
      imeiBox.current?.querySelector("input")?.focus();
    } catch (e) { setErr((e as Error).message === "exists" ? "Bu IMEI avval kiritilgan." : "Saqlanmadi, qayta urining."); }
    setSaving(false);
  };
  const sold = async (u: Unit, method: PayMethod) => {
    if (!Number(price)) return toast("Sotilgan narxini yozing");
    try { await send("/api/admin/units", "PATCH", { id: u.id, price: Number(price), method }); buzz("ok"); toast("Sotildi deb belgilandi"); setSell(null); setPrice(""); await load(); }
    catch { toast("Saqlanmadi, qayta urining"); }
  };
  const drop = async (u: Unit) => {
    if (sure !== u.id) return setSure(u.id);
    try { await api(`/api/admin/units?id=${u.id}`, { method: "DELETE" }); toast("Ombordan o'chirildi"); await load(); } catch { toast("O'chirilmadi, qayta urining"); }
    setSure(0);
  };
  const shown = list?.filter((u) => `${u.brand} ${u.model} ${u.note} ${u.imei}`.toLowerCase().includes(q.trim().toLowerCase()));

  return <>
    <section className="card stack">
      <h2>Telefon qo'shish</h2>
      <div ref={imeiBox}><Field label="IMEI raqami" inputMode="numeric" autoComplete="off" placeholder="15 ta raqam" value={v.imei} onChange={typeImei} /></div>
      {found === "busy" && <p className="row sm mut"><LoaderCircle size={18} className="spin" />Model aniqlanmoqda…</p>}
      {found === "yes" && <p className="tag done" style={{ whiteSpace: "normal", justifySelf: "start" }}>Aniqlandi: {v.brand} {v.model}</p>}
      {found === "no" && <p className="note i">Bu model ro'yxatda yo'q. Marka va modelni bir marta yozing, keyingi safar o'zi chiqadi.</p>}
      {(found === "yes" || found === "no") && <>
        <div className="two">
          <Field label="Marka" value={v.brand} placeholder="Samsung" onChange={(brand) => setV({ ...v, brand })} />
          <Field label="Model" value={v.model} placeholder="Galaxy A55" onChange={(model) => setV({ ...v, model })} />
        </div>
        <Field label="Xotira va rangi (ixtiyoriy)" value={v.note} placeholder="256 GB, qora" onChange={(note) => setV({ ...v, note })} />
      </>}
      {err && <p className="note" role="alert">{err}</p>}
      <button className="btn" disabled={saving || found === "busy"} onClick={add}>Omborga qo'shish</button>
    </section>
    {fail ? <button className="btn alt" onClick={load}>Yuklanmadi. Qayta urinish</button> : !list || !shown ? <div className="sk" style={{ height: 160 }} /> : <>
      <div className="card row between"><span className="b">Omborda</span><span className="big">{list.length} ta</span></div>
      {!list.length && <p className="card mut">Ombor bo'sh. Birinchi telefonning IMEI raqamini yuqorida kiriting.</p>}
      {list.length > 5 && <input type="search" placeholder="Model yoki IMEI bo'yicha qidirish" aria-label="Ombordan qidirish" value={q} onChange={(e) => setQ(e.target.value)} />}
      {shown.slice(0, 100).map((u) => (
        <article key={u.id} className="card stack">
          <div><p className="b">{u.brand} {u.model}</p><p className="mut xs num">{[u.note, `IMEI ${u.imei}`].filter(Boolean).join(" · ")}</p></div>
          {sell === u.id ? <>
            <Field label={`Sotilgan narxi, ${settings.currency}`} inputMode="numeric" value={price} onChange={(s) => setPrice(s.replace(/\D/g, "").slice(0, 9))} />
            <div className="two"><button className="btn s" onClick={() => sold(u, "cash")}>Naqd sotildi</button><button className="btn s alt" onClick={() => sold(u, "card")}>Karta orqali</button></div>
            <button className="btn s alt" onClick={() => setSell(null)}>Ortga</button>
          </> : <div className="two"><button className="btn s" onClick={() => { setSell(u.id); setPrice(""); }}>Sotildi</button>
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
      <section className="card stack"><div className="row between"><h2>Tushum</h2><span className="big">{m(r.cash + r.card)}</span></div>
        <div className="lines sm"><div><span>Naqd</span><span>{m(r.cash)}</span></div><div><span>Karta orqali</span><span>{m(r.card)}</span></div></div></section>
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
