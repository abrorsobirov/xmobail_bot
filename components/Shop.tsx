"use client";
import { useMemo, useState } from "react";
import { ArrowLeft, Phone, Search, SearchX } from "lucide-react";
import { CATEGORIES, money, plan, type Category, type Product } from "@/lib/shared";
import { buzz } from "@/lib/client";
import { Empty, PaySeg, Pic, PlanCard, priceOf, useApp, useBack } from "./ui";

// Filters outlive the component so that returning from a product keeps the list as it was.
let lastQuery = "", lastCat: Category | "all" = "all";

export function Shop({ onOpen, onLang }: { onOpen: (id: number) => void; onLang: () => void }) {
  const { t, lang, products, pay, settings } = useApp();
  const [q, setQ] = useState(lastQuery);
  const [cat, setCat] = useState<Category | "all">(lastCat);
  lastQuery = q; lastCat = cat;
  const cats = CATEGORIES.filter((c) => products.some((p) => p.category === c));
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return products.filter((p) => (cat === "all" || p.category === cat) && words.every((w) => `${p.name} ${p.description}`.toLowerCase().includes(w)));
  }, [products, q, cat]);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <header className="row between">
        <h1 className="logo"><i>x</i>mobail</h1>
        <div className="row" style={{ gap: 8 }}>
          {settings.phone && <a className="icon" href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`} aria-label={t.call}><Phone size={19} /></a>}
          <button className="lang" onClick={onLang}>{lang === "uz" ? "Русский" : "O'zbekcha"}</button>
        </div>
      </header>
      <div className="search"><Search size={21} /><input type="search" enterKeyHint="search" placeholder={t.search} aria-label={t.search} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <PaySeg />
      {cats.length > 1 && <div className="chips">
        {(["all", ...cats] as const).map((c) => <button key={c} className="chip" aria-pressed={cat === c} onClick={() => { buzz(); setCat(c); }}>{t[c]}</button>)}
      </div>}
      {list.length ? <div className="grid">
        {list.map((p) => {
          const price = priceOf(p, pay);
          return (
            <button key={p.id} className="prod" onClick={() => onOpen(p.id)}>
              <Pic p={p} />
              <div className={`in${p.in_stock ? "" : " off"}`}>
                <span className="nm">{p.name}</span>
                <span className="pr">{money(price, settings.currency)}</span>
                <span className="mut xs num">{!p.in_stock ? t.outStock : pay === "cash" ? t.cash : `${money(plan(price).monthly, settings.currency)} × ${t.x3}`}</span>
              </div>
            </button>
          );
        })}
      </div> : products.length
        ? <Empty icon={<SearchX size={44} />} title={t.nothing} hint={t.nothingHint} action={t.clear} onAction={() => { setQ(""); setCat("all"); }} />
        : <Empty icon={<SearchX size={44} />} title={t.noProducts} />}
    </div>
  );
}

export function ProductView({ p, onBack, onCart }: { p: Product; onBack: () => void; onCart: () => void }) {
  const { t, settings, pay, setPay, cart, setQty } = useApp();
  useBack(onBack);
  const m = (n: number) => money(n, settings.currency);
  const inCart = !!cart[p.id];
  return (
    <div className="stack l">
      <button className="icon" onClick={onBack} aria-label={t.back}><ArrowLeft size={21} /></button>
      <div className="gal">{(p.images.length ? p.images : [0]).map((_, i) => <Pic key={i} p={p} i={i} />)}</div>
      <div><p className="mut sm">{t[p.category]}</p><h1>{p.name}</h1></div>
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
