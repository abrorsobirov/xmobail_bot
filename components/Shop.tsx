"use client";
import { useState } from "react";
import { ArrowLeft, Headphones, PackageOpen, Phone, RefreshCw, Search, SearchX, Smartphone } from "lucide-react";
import { BRANDS, CATEGORIES, money, OTHER, plan, SECTIONS, sectionOf, type Product, type Section } from "@/lib/shared";
import { buzz } from "@/lib/client";
import { Logo, Empty, PaySeg, Pic, PlanCard, priceOf, useApp, useBack } from "./ui";

// Filters outlive the component so that returning from a product keeps the list as it was.
let lastQuery = "", lastSection: Section = "new", lastSub = "all";
const ICONS = { new: Smartphone, used: RefreshCw, accessories: Headphones };

export function Shop({ onOpen, onLang }: { onOpen: (id: number) => void; onLang: () => void }) {
  const { t, lang, products, pay, settings } = useApp();
  const [q, setQ] = useState(lastQuery);
  const [section, setSection] = useState<Section>(lastSection);
  const [sub, setSub] = useState(lastSub);
  lastQuery = q; lastSection = section; lastSub = sub;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const inSection = products.filter((p) => sectionOf(p) === section);
  // Samsung, Apple and "other" are always offered; the rest appear once the shop has such a product.
  const subs: string[] = section === "accessories" ? CATEGORIES.filter((c) => c !== "phones" && inSection.some((p) => p.category === c))
    : BRANDS.filter((b) => ["Samsung", "Apple", OTHER].includes(b) || inSection.some((p) => p.brand === b));
  // A search looks through the whole shop, whichever section is open.
  const list = words.length
    ? products.filter((p) => words.every((w) => `${p.brand} ${p.name} ${p.description}`.toLowerCase().includes(w)))
    : inSection.filter((p) => sub === "all" || (section === "accessories" ? p.category : p.brand) === sub);
  const label = (x: string) => (t as Record<string, string>)[x] ?? x;
  return (
    <div className="stack" style={{ gap: 14 }}>
      <header className="row between">
        <h1 className="brand"><Logo /></h1>
        <div className="row" style={{ gap: 8 }}>
          {settings.phone && <a className="icon" href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`} aria-label={t.call}><Phone size={19} /></a>}
          <button className="lang" onClick={onLang}>{lang === "uz" ? "Русский" : "O'zbekcha"}</button>
        </div>
      </header>
      <div className="search"><Search size={21} /><input type="search" enterKeyHint="search" placeholder={t.search} aria-label={t.search} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <PaySeg />
      {!words.length && <>
        <div className="secs">{SECTIONS.map((x) => {
          const Icon = ICONS[x];
          return <button key={x} aria-pressed={section === x} onClick={() => { buzz(); setSection(x); setSub("all"); }}><Icon size={22} />{t[`s_${x}`]}</button>;
        })}</div>
        {!!subs.length && <div className="chips">
          {["all", ...subs].map((x) => <button key={x} className="chip" aria-pressed={sub === x} onClick={() => { buzz(); setSub(x); }}>{label(x)}</button>)}
        </div>}
      </>}
      {list.length ? <div className="grid">
        {list.map((p) => {
          const price = priceOf(p, pay);
          return (
            <button key={p.id} className="prod" onClick={() => onOpen(p.id)}>
              <Pic p={p} />
              {sectionOf(p) === "used" && <span className="ub">{t.used}</span>}
              <div className={`in${p.in_stock ? "" : " off"}`}>
                <span className="nm">{p.name}</span>
                <span className="pr">{money(price, settings.currency)}</span>
                <span className="mut xs num">{!p.in_stock ? t.outStock : pay === "cash" ? t.cash : `${money(plan(price).monthly, settings.currency)} × ${t.x3}`}</span>
              </div>
            </button>
          );
        })}
      </div> : words.length
        ? <Empty icon={<SearchX size={44} />} title={t.nothing} hint={t.nothingHint} action={t.clear} onAction={() => setQ("")} />
        : <Empty icon={<PackageOpen size={44} />} title={t.emptySection} action={sub !== "all" && inSection.length ? t.all : undefined} onAction={() => setSub("all")} />}
    </div>
  );
}

export function ProductView({ p, onBack, onCart }: { p: Product; onBack: () => void; onCart: () => void }) {
  const { t, settings, pay, setPay, cart, setQty } = useApp();
  useBack(onBack);
  const m = (n: number) => money(n, settings.currency);
  const label = (x: string) => (x === OTHER ? t.Other : x);
  const inCart = !!cart[p.id];
  return (
    <div className="stack l">
      <button className="icon" onClick={onBack} aria-label={t.back}><ArrowLeft size={21} /></button>
      <div className="gal">{(p.images.length ? p.images : [0]).map((_, i) => <Pic key={i} p={p} i={i} />)}</div>
      <div><p className="mut sm">{sectionOf(p) === "accessories" ? t[p.category] : [t[`s_${p.condition}`], label(p.brand)].join(" · ")}</p><h1>{p.name}</h1></div>
      <div className="stack" style={{ gap: 10 }}>
        {(["cash", "installment"] as const).map((k) => (
          <button key={k} className="opt" aria-pressed={pay === k} onClick={() => setPay(k)}>
            <span className="b">{k === "cash" ? t.payCash : t.payInst}</span><span className="big">{m(priceOf(p, k))}</span>
          </button>
        ))}
        {pay === "installment" && <PlanCard total={p.price_installment} />}
      </div>
      {p.description && <section><h2>{t.about}</h2><p style={{ whiteSpace: "pre-line", marginTop: 6 }}>{p.description}</p></section>}
      <div className="bar"><div>
        <button className="btn" disabled={!p.in_stock} onClick={() => (inCart ? onCart() : (setQty(p.id, 1), buzz("ok")))}>
          {!p.in_stock ? t.outStock : inCart ? t.inCart : t.addCart}
        </button>
      </div></div>
    </div>
  );
}
