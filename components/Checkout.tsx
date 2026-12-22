"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapPin, ArrowLeft, Camera as CamIcon, Check, Image as ImageIcon, LoaderCircle, ScanFace } from "lucide-react";
import { CITIZENSHIPS, docsFor, itemName, LOCATION_REQUIRED, money, needsPatent, PASSPORT_FIELDS, passportProblems, validPhone, type Doc, type RegVia } from "@/lib/shared";
import { api, buzz, newId, onComputer, send, toJpeg, wa } from "@/lib/client";
import { DayPicker, dayText, Field, Picker, PlanCard, useApp, useBack } from "./ui";
import { useLines } from "./CartView";
import { Camera } from "./Camera";
import { loadFaceDetector } from "@/lib/face";
import { findPlace, openPlaceSettings, type PlaceResult } from "@/lib/location";

type Step = "pass" | "you" | "contacts" | "docs" | "review";
type Photo = { blob: Blob; url: string };
const FIELDS: Record<"cash" | "installment", Partial<Record<Step, string[]>>> = {
  cash: { you: ["first_name", "phone"] },
  installment: { you: ["last_name", "first_name", "middle_name", "phone"], contacts: ["extra_name", "extra_phone", "uz_name", "uz_phone"] },
};

export function Checkout({ onBack, onOrders }: { onBack: () => void; onOrders: () => void }) {
  const { t, lang, pay, settings, user, clearCart, reload, toast } = useApp();
  const { lines, total } = useLines();
  const inst = pay === "installment";
  const steps: Step[] = inst ? ["pass", "you", "contacts", "docs", "review"] : ["you", "review"];
  const [at, setAt] = useState(0);
  const step = steps[at];
  const [d, setD] = useState<Record<string, string>>({ first_name: user.first_name, last_name: user.last_name });
  const [delivery, setDelivery] = useState(false);
  const [photos, setPhotos] = useState<Partial<Record<Doc, Photo>>>({});
  const [via, setVia] = useState<RegVia>("paper");
  const [patent, setPatent] = useState(true);
  const docs = docsFor(via, d.citizenship, patent);
  const [place, setPlace] = useState<PlaceResult | "busy" | null>(null);
  const [payDay, setPayDay] = useState<number>();
  const [cam, setCam] = useState<Doc | null>(null);
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [doneId, setDoneId] = useState<number>();
  const requestId = useRef(newId());

  const back = useCallback(() => { if (busy) return; if (doneId) return onOrders(); setErr(""); setTried(false); if (at) setAt(at - 1); else onBack(); }, [at, busy, doneId, onBack, onOrders]);
  useBack(back);
  const closeCam = useCallback(() => setCam(null), []);
  useEffect(() => { window.scrollTo(0, 0); }, [at, doneId]);
  // The detector is a few megabytes, so fetch it while the contacts are being typed.
  useEffect(() => { if (step === "contacts") loadFaceDetector().catch(() => {}); }, [step]);
  const latest = useRef(photos); latest.current = photos;
  useEffect(() => () => Object.values(latest.current).forEach((p) => p && URL.revokeObjectURL(p.url)), []);

  const problems = useMemo(() => {
    const out: Record<string, string> = {};
    for (const k of FIELDS[pay][step] ?? []) {
      if (!d[k]?.trim()) out[k] = t.required;
      else if (k.endsWith("phone") && !validPhone(d[k])) out[k] = t.e_phone;
    }
    if (step === "pass") for (const [k, e] of Object.entries(passportProblems(d, new Date().toLocaleDateString("sv-SE")))) out[k] = t[e];
    if (step === "you" && inst && !payDay) out.pay_day = t.required;
    if (step === "you" && delivery && !d.address?.trim()) out.address = t.required;
    if (step === "docs") for (const k of docsFor(via, d.citizenship, patent)) if (!photos[k]) out[k] = t.required;
    if (step === "docs" && LOCATION_REQUIRED && (!place || typeof place === "string")) out.place = t.required;
    if (step === "review" && inst && !consent) out.consent = t.required;
    return out;
  }, [d, delivery, photos, via, patent, place, payDay, consent, step, pay, inst, t]);

  const locate = useCallback(async () => {
    setPlace("busy");
    const r = await findPlace();
    setPlace(r);
    if (r === "denied" && !onComputer()) send("/api/location-refused", "POST", { name: [d.last_name, d.first_name].filter(Boolean).join(" "), phone: d.phone }).catch(() => {});
  }, [d.last_name, d.first_name, d.phone]);
  useEffect(() => { if (step === "docs" && place === null) locate(); }, [step, place, locate]);

  const f = (k: string, label: string, rest: object = {}) =>
    <Field key={k} label={label} value={d[k] ?? ""} onChange={(v) => setD((x) => ({ ...x, [k]: v }))} error={tried ? problems[k] : undefined} {...rest} />;
  const tel = { type: "tel", inputMode: "tel", placeholder: "+" };

  const canAsk = !!wa()?.initData && wa()?.isVersionAtLeast?.("6.9");
  const askPhone = () => wa().requestContact((ok: boolean, r: any) => {
    const n = r?.responseUnsafe?.contact?.phone_number;
    if (ok && n) setD((x) => ({ ...x, phone: n.startsWith("+") ? n : `+${n}` }));
  });

  async function submit() {
    setBusy(true); setErr("");
    try {
      const form = new FormData();
      form.set("order", JSON.stringify({
        request_id: requestId.current, pay_type: pay, total, consent, pay_day: payDay, reg_via: via, patent, place: place && typeof place === "object" ? place : undefined,
        items: lines.map((l) => ({ id: l.p.id, qty: l.qty })), details: { ...d, delivery: delivery ? "delivery" : "pickup" },
      }));
      if (inst) for (const k of docs) form.set(k, photos[k]!.blob, `${k}.jpg`);
      const r = await api<{ id: number }>("/api/orders", { method: "POST", body: form });
      buzz("ok"); setDoneId(r.id); clearCart();
    } catch (e) {
      const code = (e as Error).message;
      buzz("bad");
      setErr((t as Record<string, string>)[`e_${code}`] ?? t.e_server);
      if (code === "price" || code === "stock") reload().catch(() => {});
    } finally { setBusy(false); }
  }
  const keep = (k: Doc, blob: Blob) => setPhotos((x) => {
    if (x[k]) URL.revokeObjectURL(x[k]!.url);
    return { ...x, [k]: { blob, url: URL.createObjectURL(blob) } };
  });
  const pickShot = async (file?: File) => {
    if (!file) return;
    try { const img = await createImageBitmap(file); keep("amina", await toJpeg(img, img.width, img.height, 2000)); buzz("ok"); }
    catch { toast(t.e_shot); }
  };
  const docRow = (k: Doc) => {
    const p = photos[k], shot = k === "amina";
    const inner = <>
      <span className="th">{p ? <img src={p.url} alt="" /> : k === "face" ? <ScanFace size={24} /> : shot ? <ImageIcon size={23} /> : <CamIcon size={23} />}</span>
      <span style={{ flex: 1 }}><span className="b sm">{t[k]}</span><br />
        <span className="xs" style={{ color: p ? "var(--ok)" : tried ? "var(--bad)" : "var(--mut)" }}>
          {p ? `${t.taken} · ${shot ? t.chooseShot : t.retake}` : k === "face" ? t.faceHint : shot ? t.aminaHint : t.shoot}</span></span>
      {p && <Check size={21} color="var(--ok)" />}
    </>;
    return shot
      ? <label key={k} className="doc" style={{ cursor: "pointer" }}>{inner}<input className="vh" type="file" accept="image/*" onChange={(e) => { pickShot(e.target.files?.[0]); e.target.value = ""; }} /></label>
      : <button key={k} className="doc" onClick={() => { buzz(); setCam(k); }}>{inner}</button>;
  };
  const next = () => {
    if (Object.keys(problems).length) {
      setTried(true); buzz("bad");
      setTimeout(() => document.querySelector(".field.err")?.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
      return;
    }
    setTried(false); setErr("");
    if (step === "review") submit(); else { buzz(); setAt(at + 1); }
  };

  if (doneId) return (
    <div className="empty" style={{ paddingTop: "18vh" }}>
      <div className="okmark"><Check size={42} strokeWidth={3} /></div>
      <h1>{inst ? t.sentApp : t.sent}</h1><p className="b num">№{doneId}</p><p className="mut">{inst ? t.sentAppHint : t.sentHint}</p>
      <button className="btn" onClick={onOrders}>{t.see}</button>
    </div>
  );

  return (
    <div className="stack l">
      <div className="stack">
        <div className="row"><button className="icon" onClick={back} aria-label={t.back}><ArrowLeft size={21} /></button>
          <div><p className="mut xs">{t.step} {at + 1}/{steps.length}</p><h1>{t[step]}</h1></div></div>
        <div className="prog" aria-hidden>{steps.map((s, i) => <i key={s} className={i <= at ? "on" : ""} />)}</div>
      </div>

      {step === "pass" && <>
        {onComputer() && <p className="note" role="alert">{t.onPhone}</p>}
        <div className="stack">
          <Picker label={t.citizenship} placeholder={t.pickCountry} value={d.citizenship as (typeof CITIZENSHIPS)[number] | undefined}
            options={CITIZENSHIPS.map((c) => ({ id: c, name: t[`c_${c}`] }))}
            onChange={(c) => setD((x) => ({ ...x, citizenship: c }))} error={tried ? problems.citizenship : undefined} />
        </div>
        <div className="stack">
          <h2>{t.passport}</h2>
          {f("passport_number", t.passport_number, { placeholder: d.citizenship === "ru" ? "4510 123456" : "AA 1234567", autoCapitalize: "characters", autoComplete: "off", maxLength: 24 })}
          {f("birth_date", t.birth_date, { type: "date" })}
          {f("passport_issued", t.passport_issued, { type: "date" })}
          {d.citizenship !== "ru" && f("passport_expires", t.passport_expires, { type: "date" })}
          {f("passport_by", t.passport_by, { autoComplete: "off", maxLength: 200 })}
        </div>
      </>}

      {step === "you" && <>
        <div className="stack">
          {inst && f("last_name", t.lastName, { autoComplete: "family-name" })}
          {f("first_name", t.firstName, { autoComplete: "given-name" })}
          {inst && f("middle_name", t.middleName, { autoComplete: "additional-name" })}
          {f("phone", t.phone, { ...tel, autoComplete: "tel" })}
          {canAsk && <button className="btn alt s" onClick={askPhone}>{t.fromTg}</button>}
        </div>
        <div className="stack">
          <h2>{t.receive}</h2>
          {settings.delivery && <div className="seg">
            <button aria-pressed={!delivery} onClick={() => setDelivery(false)}>{t.pickup}</button>
            <button aria-pressed={delivery} onClick={() => setDelivery(true)}>{t.delivery}</button>
          </div>}
          {delivery ? f("address", t.address, { autoComplete: "street-address" })
            : <p className="card sm">{settings.pickup_address || t.pickup}</p>}
          {f("comment", t.comment)}
        </div>
        {inst && <div className="stack">
          <h2>{t.payDay}</h2>
          <DayPicker label={t.payDayAsk} value={payDay} onChange={setPayDay} error={tried ? problems.pay_day : undefined} />
          {payDay && <><PlanCard total={total} day={payDay} /><p className="mut xs">{t.payDayNote}</p></>}
        </div>}
      </>}

      {step === "contacts" && <>
        <div className="stack"><h2>{t.extra}</h2>{f("extra_name", t.fullName)}{f("extra_phone", t.phone, tel)}</div>
        <div className="stack"><h2>{t.inUz}</h2>{f("uz_name", t.fullName)}{f("uz_phone", t.phone, { ...tel, placeholder: "+998" })}</div>
      </>}

      {step === "docs" && <div className="stack">
        <p className="mut sm">{t.docsHint}</p>
        <button className="doc" disabled={place === "busy"} onClick={() => { buzz(); if (place === "denied" && openPlaceSettings()) { setPlace("off"); return; } locate(); }}>
          <span className="th">{place === "busy" ? <LoaderCircle size={23} className="spin" /> : <MapPin size={23} />}</span>
          <span style={{ flex: 1 }}><span className="b sm">{t.place}</span><br />
            <span className="xs" style={{ color: place && typeof place === "object" ? "var(--ok)" : place === "denied" || place === "off" ? "var(--bad)" : "var(--mut)" }}>
              {place === "denied" ? t.placeDenied : place === "off" ? t.placeOff : place && place !== "busy" ? t.placeOk : t.placeBusy}</span></span>
          {place && typeof place === "object" && <Check size={21} color="var(--ok)" />}
        </button>
        {LOCATION_REQUIRED && !(place && typeof place === "object") && <p className="mut xs">{t.placeWhy}</p>}
        {docs.slice(0, 2).map(docRow)}
        {d.citizenship !== "ru" && <><h2 style={{ marginTop: 8 }}>{t.regWhere}</h2>
        <div className="seg">
          <button aria-pressed={via === "paper"} onClick={() => { buzz(); setVia("paper"); }}>{t.regPaper}</button>
          <button aria-pressed={via === "amina"} onClick={() => { buzz(); setVia("amina"); }}>{t.regAmina}</button>
        </div></>}
        {docs.slice(2).filter((k) => !k.startsWith("patent")).map(docRow)}
        {needsPatent(d.citizenship) && <><h2 style={{ marginTop: 8 }}>{t.patentAsk}</h2>
        <div className="seg">
          <button aria-pressed={patent} onClick={() => { buzz(); setPatent(true); }}>{t.patentYes}</button>
          <button aria-pressed={!patent} onClick={() => { buzz(); setPatent(false); }}>{t.patentNo}</button>
        </div>
        {!patent && <p className="mut sm">{t.patentNote}</p>}</>}
        {docs.filter((k) => k.startsWith("patent")).map(docRow)}
        {tried && !!Object.keys(problems).length && <p className="note" role="alert">{Object.keys(problems).join() === "place" ? t.placeWhy : t.e_photos}</p>}
      </div>}

      {step === "review" && <>
        <div className="card lines">
          {lines.map((l) => <div key={l.p.id}><span>{itemName(l.p, lang)}{l.qty > 1 && ` × ${l.qty}`}</span><span>{money(l.price * l.qty, settings.currency)}</span></div>)}
          <div style={{ fontSize: 18 }}><span>{t.total}</span><span>{money(total, settings.currency)}</span></div>
        </div>
        {inst && <PlanCard total={total} day={payDay} />}
        <div className="card lines">
          <div><span>{t.howPay}</span><span>{inst ? t.payInst : t.payCash}</span></div>
          {inst && <div><span>{t.payDay}</span><span>{t.payDayEach.replace("{n}", String(payDay))}</span></div>}
          <div><span>{t.fullName}</span><span>{[inst && d.last_name, d.first_name, inst && d.middle_name].filter(Boolean).join(" ")}</span></div>
          {inst && <><div><span>{t.citizenship}</span><span>{t[`c_${d.citizenship}` as "c_uz"]}</span></div>
            {PASSPORT_FIELDS.filter((k) => k !== "passport_expires" || d.citizenship !== "ru").map((k) => <div key={k}><span>{t[k]}</span><span>{/date|issued|expires/.test(k) ? dayText(d[k] ?? "") : d[k]}</span></div>)}</>}
          <div><span>{t.phone}</span><span>{d.phone}</span></div>
          {inst && <><div><span>{t.extra}</span><span>{d.extra_name}, {d.extra_phone}</span></div>
            <div><span>{t.inUz}</span><span>{d.uz_name}, {d.uz_phone}</span></div></>}
          <div><span>{t.receive}</span><span>{delivery ? d.address : t.pickup}</span></div>
        </div>
        {inst && <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span style={{ color: tried && !consent ? "var(--bad)" : undefined }}>{t.consent}</span></label>}
        {err && <p className="note" role="alert">{err}</p>}
      </>}

      <div className="bar"><div><button className="btn" disabled={busy || !lines.length} onClick={next}>
        {busy ? <><LoaderCircle size={20} className="spin" />{t.sending}</> : step !== "review" ? t.next : inst ? t.sendApp : t.send}
      </button></div></div>
      {cam && <Camera key={cam} face={cam === "face"} title={t[cam]} onClose={closeCam} onShot={(blob) => { keep(cam, blob); setCam(null); }} />}
    </div>
  );
}
