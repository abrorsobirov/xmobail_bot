"use client";
import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { validImei, type Color, type Condition, type Origin } from "@/lib/shared";
import { api, buzz, send } from "@/lib/client";
import { ColorPicker, Field, OriginPicker, useApp } from "./ui";
import { Photos } from "./Photos";

const EMPTY = { imei: "", brand: "", model: "", note: "", color: "" as Color | "", origin: null as Origin | "" | null, condition: "" as Condition | "", cash: "", inst: "", description: "" };
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 9);

/** Adds one phone by its IMEI: to the stock and, with its price and pictures, to the shop at the same time. */
export function AddPhone({ onAdded }: { onAdded?: () => void }) {
  const { settings, toast, reload } = useApp();
  const [v, setV] = useState(EMPTY);
  const [found, setFound] = useState<"" | "busy" | "yes" | "no">("");
  const [images, setImages] = useState<number[]>([]);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const current = useRef("");
  const imeiBox = useRef<HTMLDivElement>(null);

  const typeImei = async (raw: string) => {
    const imei = raw.replace(/\D/g, "").slice(0, 15);
    current.current = imei; setErr(""); setFound("");
    setV((x) => ({ ...x, imei, brand: "", model: "", cash: "", inst: "" }));
    if (imei.length < 15) return;
    if (!validImei(imei)) return setErr("IMEI xato yozilgan. Telefonda *#06# terib, raqamni solishtiring.");
    setFound("busy");
    type Known = { brand?: string; model?: string; price_cash?: number; price_installment?: number };
    const r = await api<Known>(`/api/admin/units?imei=${imei}`).catch(() => ({}) as Known);
    if (current.current !== imei) return;
    setFound(r.model ? "yes" : "no");
    setV((x) => ({ ...x, brand: r.brand ?? "", model: r.model ?? "", cash: String(r.price_cash ?? ""), inst: String(r.price_installment ?? "") }));
  };
  const add = async () => {
    if (!validImei(v.imei)) return setErr("IMEI 15 ta raqamdan iborat. Telefonda *#06# terib ko'ring.");
    if (!v.brand.trim() || !v.model.trim()) return setErr("Marka va modelni yozing.");
    if (!v.color) return setErr("Telefon rangini tanlang.");
    if (v.origin === null) return setErr("Telefon qayerda ishlab chiqarilganini tanlang.");
    if (!v.condition) return setErr("Telefon yangimi yoki b/u, tanlang.");
    if (!Number(v.cash) || !Number(v.inst)) return setErr("Naqd va muddatli narxini yozing.");
    setSaving(true); setErr("");
    try {
      await send("/api/admin/units", "POST", { imei: v.imei, brand: v.brand, model: v.model, note: v.note, color: v.color, origin: v.origin, condition: v.condition, price_cash: Number(v.cash), price_installment: Number(v.inst), description: v.condition === "used" ? v.description : "", images });
      buzz("ok"); toast(`${v.brand} ${v.model} omborga qo'shildi va sotuvga chiqdi`);
      current.current = ""; setV(EMPTY); setImages([]); setFound(""); reload().catch(() => {}); onAdded?.();
      imeiBox.current?.querySelector("input")?.focus();
    } catch (e) { setErr((e as Error).message === "exists" ? "Bu IMEI avval kiritilgan." : "Saqlanmadi, qayta urining."); }
    setSaving(false);
  };
  const edit = (x: Partial<typeof EMPTY>) => { setErr(""); setV({ ...v, ...x }); };
  return (
    <section className="card stack">
      <h2>Telefon qo'shish</h2>
      <div ref={imeiBox}><Field label="IMEI raqami" inputMode="numeric" autoComplete="off" placeholder="15 ta raqam" value={v.imei} onChange={typeImei} /></div>
      {found === "busy" && <p className="row sm mut"><LoaderCircle size={18} className="spin" />Model aniqlanmoqda…</p>}
      {found === "yes" && <p className="tag done" style={{ whiteSpace: "normal", justifySelf: "start" }}>Aniqlandi: {v.brand} {v.model}</p>}
      {found === "no" && <p className="note i">Bu model ro'yxatda yo'q. Marka va modelni bir marta yozing, keyingi safar o'zi chiqadi.</p>}
      {(found === "yes" || found === "no") && <>
        <div className="two">
          <Field label="Marka" value={v.brand} placeholder="Samsung" onChange={(brand) => edit({ brand })} />
          <Field label="Model" value={v.model} placeholder="Galaxy A55" onChange={(model) => edit({ model })} />
        </div>
        <Field label="Xotirasi (ixtiyoriy)" value={v.note} placeholder="256 GB" onChange={(note) => edit({ note })} />
        <ColorPicker label="Telefon rangi" value={v.color} onChange={(color) => edit({ color })} />
        <OriginPicker key={v.imei} label="Qayerda ishlab chiqarilgan? (qutisida yozilgan)" brand={v.brand} value={v.origin} onChange={(origin) => edit({ origin })} />
        <div className="field"><span>Telefon yangimi yoki b/u?</span><div className="seg">{(["new", "used"] as const).map((c) =>
          <button key={c} aria-pressed={v.condition === c} onClick={() => edit({ condition: c })}>{c === "new" ? "Yangi" : "B/u"}</button>)}</div></div>
        <div className="two">
          <Field label={`Naqd narxi, ${settings.currency}`} inputMode="numeric" value={v.cash} onChange={(s) => edit({ cash: digits(s) })} />
          <Field label={`Muddatli, ${settings.currency}`} inputMode="numeric" value={v.inst} onChange={(s) => edit({ inst: digits(s) })} />
        </div>
        <Photos label="Telefon rasmini qo'ying (6 tagacha)" images={images} onChange={setImages} onBusy={setUp} />
        {v.condition === "used" && <Field label="Tavsif (ixtiyoriy)" area value={v.description} placeholder="Batareyasi 87%, ekranida mayda chiziq bor" onChange={(description) => edit({ description })} />}
        <p className="mut sm">Saqlasangiz, telefon omborga yoziladi va do'konda shu narxda sotuvga chiqadi.</p>
      </>}
      {err && <p className="note" role="alert">{err}</p>}
      <button className="btn" disabled={saving || up || found === "busy"} onClick={add}>{saving ? "Saqlanmoqda…" : "Telefonni saqlash"}</button>
    </section>
  );
}
