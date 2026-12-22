"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy, Paperclip, Phone } from "lucide-react";
import { money } from "@/lib/shared";
import { api, buzz, toJpeg } from "@/lib/client";
import { dayText, useApp, useCopy } from "./ui";

type Due = { n: number; due: string; amount: number; claimed: boolean; phone: string; bank: string; name: string };

/** One payment by SBP: where to send it, how much, and "I have paid". */
export function PayBox({ id, onPaid }: { id: number; onPaid: () => void }) {
  const { t, settings, toast } = useApp();
  const copy = useCopy();
  const [p, setP] = useState<Due>();
  const [fail, setFail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<{ blob: Blob; name: string }>();
  const load = useCallback(() => { setFail(false); api<Due>(`/api/pay?id=${id}`).then(setP, () => setFail(true)); }, [id]);
  useEffect(load, [load]);
  if (fail) return <button className="btn s alt" onClick={load}>{t.loadFail}. {t.retry}</button>;
  if (!p) return <div className="sk" style={{ height: 200 }} />;
  const pick = async (f?: File) => {
    if (!f) return;
    try {
      if (f.type === "application/pdf") { if (f.size > 4_000_000) throw new Error("size"); return setReceipt({ blob: f, name: f.name }); }
      const img = await createImageBitmap(f);
      setReceipt({ blob: await toJpeg(img, img.width, img.height), name: f.name });
    } catch { buzz("bad"); toast(t.sbpBadFile); }
  };
  const paid = async () => {
    if (!receipt) { buzz("bad"); return toast(t.sbpNeed); }
    const form = new FormData();
    form.set("id", String(id)); form.set("n", String(p.n)); form.set("receipt", receipt.blob, "receipt");
    setBusy(true);
    try { await api("/api/pay", { method: "POST", body: form }); buzz("ok"); toast(t.sbpSent); onPaid(); }
    catch (e) { buzz("bad"); toast((e as Error).message === "net" ? t.e_net : t.e_server); setBusy(false); }
  };
  const row = (label: string, text: string, raw: string) => (
    <button className="copy" onClick={() => copy(raw, t.copied)} aria-label={`${label}: ${text}. ${t.copy}`}><span><small>{label}</small><b className="num">{text}</b></span><Copy size={19} aria-hidden /></button>
  );
  return (
    <div className="stack">
      {row(t.sbpPhone, p.phone, p.phone.replace(/[^+\d]/g, ""))}
      {row(`${t.sbpSum}, ${p.n ? dayText(p.due) : t.first50}`, money(p.amount, settings.currency), String(p.amount))}
      <div className="lines sm"><div><span>{t.sbpBank}</span><span>{p.bank}</span></div><div><span>{t.sbpName}</span><span>{p.name}</span></div></div>
      <ol className="steps sm"><li>{t.sbp1}</li><li>{t.sbp2}</li><li>{t.sbp3}</li></ol>
      <label className="btn s alt"><Paperclip size={18} aria-hidden /><span className="cut">{receipt ? receipt.name : t.sbpFile}</span>
        <input className="vh" type="file" accept="image/*,application/pdf" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <button className="btn" disabled={busy} onClick={paid}>{busy ? t.sending : t.sbpDone}</button>
      {settings.phone && <a className="btn s alt" href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}><Phone size={18} />{t.call}</a>}
    </div>
  );
}
