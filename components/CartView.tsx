"use client";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { money, originName } from "@/lib/shared";
import { ColorTag, Empty, PaySeg, Pic, PlanCard, priceOf, useApp } from "./ui";

export function useLines() {
  const { products, cart, pay } = useApp();
  const lines = products.filter((p) => cart[p.id] && p.in_stock).map((p) => ({ p, qty: cart[p.id], price: priceOf(p, pay) }));
  return { lines, total: lines.reduce((s, l) => s + l.price * l.qty, 0) };
}

export function CartView({ onShop, onCheckout }: { onShop: () => void; onCheckout: () => void }) {
  const { t, lang, settings, setQty, pay } = useApp();
  const { lines, total } = useLines();
  if (!lines.length) return <Empty icon={<ShoppingBag size={44} />} title={t.emptyCart} hint={t.emptyCartHint} action={t.toShop} onAction={onShop} />;
  return (
    <div className="stack">
      <h1>{t.cart}</h1>
      {lines.map(({ p, qty, price }) => (
        <div key={p.id} className="card item">
          <Pic p={p} />
          <div style={{ flex: 1, minWidth: 0 }} className="stack">
            <span className="sm">{p.name}{p.color && <><br /><ColorTag c={p.color} lang={lang} /></>}{p.origin && <><br /><span className="mut xs">{originName(p.origin, lang)}</span></>}</span>
            <div className="row between" style={{ flexWrap: "wrap", gap: 8 }}>
              <span className="b num">{money(price * qty, settings.currency)}</span>
              <div className="qty">
                <button aria-label={qty === 1 ? t.remove : "−1"} onClick={() => setQty(p.id, qty - 1)}>{qty === 1 ? <Trash2 size={18} /> : <Minus size={18} />}</button>
                <span className="num">{qty}</span>
                <button aria-label="+1" onClick={() => setQty(p.id, qty + 1)}><Plus size={18} /></button>
              </div>
            </div>
          </div>
        </div>
      ))}
      <PaySeg />
      {pay === "installment" && <PlanCard total={total} />}
      <div className="card row between"><span className="b">{t.total}</span><span className="big">{money(total, settings.currency)}</span></div>
      <button className="btn" onClick={onCheckout}>{t.checkout}</button>
    </div>
  );
}
