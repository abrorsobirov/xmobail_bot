"use client";
import { useState } from "react";
import { Camera, Contact, FileText, IdCard, MapPin, ScanFace, Stamp } from "lucide-react";
import { CITIZENSHIPS, money, needsPatent, plan } from "@/lib/shared";
import type { Lang } from "@/lib/i18n";
import { MODELS } from "@/lib/models";
import { SITE } from "@/lib/site-text";
import { useStage } from "./Viewer";

/** The opening picture: a phone on its side in front of the shop's X. */
export function Opening({ label }: { label: string }) {
  const { canvas, state } = useStage({ sign: true }, (s) => { const m = MODELS.find((x) => x.id === "iphone-18-pro")!; s.show(m, m.shades[0][1]); });
  return <div className={`open ${state}`}><canvas ref={canvas} role="img" aria-label={label} /></div>;
}

export function Calc({ lang, currency }: { lang: Lang; currency: string }) {
  const t = SITE[lang], [price, setPrice] = useState(60000), p = plan(price);
  const cells = [[t.now, p.down], [t.m1, p.parts[0]], [t.m2, p.parts[1]], [t.m3, p.parts[2]]] as const;
  return (
    <div className="calc">
      <label htmlFor="price">{t.price}</label>
      <output htmlFor="price">{money(price, currency)}</output>
      <input id="price" type="range" min={6000} max={240000} step={1000} value={price} aria-valuetext={money(price, currency)} onChange={(e) => setPrice(Number(e.target.value))} style={{ "--p": `${((price - 6000) / 234000) * 100}%` } as React.CSSProperties} />
      <ol>{cells.map(([name, sum]) => <li key={name}><span>{name}</span><b>{money(sum, currency)}</b></li>)}</ol>
    </div>
  );
}

export function Docs({ lang }: { lang: Lang }) {
  const t = SITE[lang], [who, setWho] = useState<string>("uz"), foreign = who !== "ru";
  const list = [[IdCard, t.passport], [Stamp, foreign ? t.regAmina : t.reg], ...(foreign ? [[FileText, t.mig]] : []), ...(needsPatent(who) ? [[FileText, t.patent]] : []), [ScanFace, t.face], [Contact, t.people], [MapPin, t.place]] as [typeof IdCard, string][];
  return (
    <div className="docs">
      <div className="tabsm all" role="group" aria-label={t.docsSub}>{CITIZENSHIPS.map((c) => <button key={c} aria-pressed={who === c} onClick={() => setWho(c)}>{t.c[c]}</button>)}</div>
      <ul aria-live="polite">{list.map(([Icon, text]) => <li key={text}><Icon size={26} strokeWidth={1.6} aria-hidden />{text}</li>)}</ul>
      <p className="noteb"><Camera size={20} aria-hidden />{t.docsNote}</p>
    </div>
  );
}
