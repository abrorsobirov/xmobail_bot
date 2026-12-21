"use client";
import { useCallback, useEffect, useState } from "react";
import { Package, WifiOff } from "lucide-react";
import { money, type Order } from "@/lib/shared";
import { api } from "@/lib/client";
import { dayText, Empty, itemsText, useApp } from "./ui";

export const when = (s: string) => {
  const d = new Date(s), p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export function Orders({ onShop }: { onShop: () => void }) {
  const { t, settings } = useApp();
  const [list, setList] = useState<Order[]>();
  const [fail, setFail] = useState(false);
  const load = useCallback(() => { setFail(false); api<Order[]>("/api/orders").then(setList, () => setFail(true)); }, []);
  useEffect(load, [load]);
  if (fail) return <Empty icon={<WifiOff size={44} />} title={t.loadFail} action={t.retry} onAction={load} />;
  if (!list) return <div className="stack"><h1>{t.orders}</h1>{[0, 1].map((i) => <div key={i} className="sk" style={{ height: 118 }} />)}</div>;
  if (!list.length) return <Empty icon={<Package size={44} />} title={t.emptyOrders} hint={t.emptyOrdersHint} action={t.toShop} onAction={onShop} />;
  return (
    <div className="stack"><h1>{t.orders}</h1>
      {list.map((o) => (
        <article key={o.id} className="card stack" style={{ gap: 8 }}>
          <div className="row between"><h2 className="num">№{o.id}</h2><span className={`tag ${o.status}`}>{o.status === "done" && o.pay_type === "installment" ? t.paid : t[`st_${o.status}`]}</span></div>
          <p className="sm">{itemsText(o.items)}</p>
          <div className="row between"><span className="mut xs num">{when(o.created_at)}</span>
            <span className="b num">{money(o.total, settings.currency)}</span></div>
          {!!o.payments.length && <div className="lines sm">{o.payments.map((p) => (
            <div key={p.n}><span>{p.n ? dayText(p.due) : `${t.now} (50%)`}</span>
              <span style={{ color: p.paid_at ? "var(--ok)" : undefined }}>{money(p.amount, settings.currency)}{p.paid_at && ` · ${t.paid}`}</span></div>
          ))}</div>}
          <span className="mut xs">{o.pay_type === "cash" ? t.payCash : t.payInst}</span>
        </article>
      ))}
    </div>
  );
}
