"use client";
import { useCallback, useEffect, useState } from "react";
import { Package, WifiOff } from "lucide-react";
import { money, plan, type Order } from "@/lib/shared";
import { api, buzz } from "@/lib/client";
import { PayBox } from "./PayBox";
import { dayText, Empty, itemsText, useApp } from "./ui";

export const when = (s: string) => {
  const d = new Date(s), p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function Orders({ onShop, payId }: { onShop: () => void; payId?: number }) {
  const { t, lang, settings } = useApp();
  const [list, setList] = useState<Order[]>();
  const [fail, setFail] = useState(false);
  // The bot's reminder opens the app straight on the payment it is about.
  const [paying, setPaying] = useState(payId);
  const load = useCallback(() => { setFail(false); api<Order[]>("/api/orders").then(setList, () => setFail(true)); }, []);
  useEffect(load, [load]);
  // The customer leaves for the bank app and comes back.
  useEffect(() => {
    const back = () => { if (document.visibilityState === "visible") api<Order[]>("/api/orders").then(setList, () => {}); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const ready = !!list;
  useEffect(() => { if (ready && payId) document.getElementById(`o${payId}`)?.scrollIntoView({ block: "start" }); }, [ready, payId]);
  if (fail) return <Empty icon={<WifiOff size={44} />} title={t.loadFail} action={t.retry} onAction={load} />;
  if (!list) return <div className="stack"><h1>{t.orders}</h1>{[0, 1].map((i) => <div key={i} className="sk" style={{ height: 118 }} />)}</div>;
  if (!list.length) return <Empty icon={<Package size={44} />} title={t.emptyOrders} hint={t.emptyOrdersHint} action={t.toShop} onAction={onShop} />;
  return (
    <div className="stack"><h1>{t.orders}</h1>
      {list.map((o) => { const first = o.status === "confirmed" && o.pay_type === "installment";
        const next = first ? { amount: plan(o.total).down, claimed: !!o.down_claimed } : o.status === "active" ? o.payments.find((p) => !p.paid_at) : undefined; return (
        <article key={o.id} id={`o${o.id}`} className="card stack" style={{ gap: 8 }}>
          <div className="row between"><h2 className="num">№{o.id}</h2><span className={`tag ${o.status}`}>{o.status === "done" && o.pay_type === "installment" ? t.paid : t[`st_${o.status}`]}</span></div>
          <p className="sm">{itemsText(o.items, lang)}</p>
          <div className="row between"><span className="mut xs num">{when(o.created_at)}</span>
            <span className="b num">{money(o.total, settings.currency)}</span></div>
          {!!o.payments.length && <div className="lines sm">{o.payments.map((p) => (
            <div key={p.n}><span>{p.n ? dayText(p.due) : `${t.now} (50%)`}</span>
              <span style={{ color: p.paid_at ? "var(--ok)" : undefined }}>{money(p.amount, settings.currency)}{p.paid_at && ` · ${t.paid}`}</span></div>
          ))}</div>}
          <span className="mut xs">{o.pay_type === "cash" ? t.payCash : t.installment}</span>
          {first && !next?.claimed && <p className="note i">{t.payFirst}: <b className="num">{money(plan(o.total).down, settings.currency)}</b>. {t.payFirstHow}</p>}
          {next?.claimed ? <p className="note i">{money(next.amount, settings.currency)}: {t.sbpWait}</p>
            : next && settings.sbp && (paying === o.id
              ? <><h2>{t.sbpTitle}</h2><PayBox id={o.id} onPaid={() => { setPaying(undefined); load(); }} /></>
              : <button className="btn" onClick={() => { buzz(); setPaying(o.id); }}>{t.sbpPay}: {money(next.amount, settings.currency)}</button>)}
        </article>
      ); })}
    </div>
  );
}
