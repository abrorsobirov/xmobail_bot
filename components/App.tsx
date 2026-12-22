"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { House, Package, Send, Settings2, ShoppingBag, WifiOff } from "lucide-react";
import type { PayType, Product, Settings } from "@/lib/shared";
import { DICT, type Lang } from "@/lib/i18n";
import { api, buzz, send, store, wa } from "@/lib/client";
import { Logo, AppCtx, Empty, type Cart, type Ctx } from "./ui";
import { ProductView, Shop } from "./Shop";
import { CartView } from "./CartView";
import { Checkout } from "./Checkout";
import { Orders } from "./Orders";
import { Admin } from "./Admin";

type Tab = "shop" | "cart" | "orders" | "admin";
type Boot = { products: Product[]; settings: Settings; staff: boolean; user: { first_name: string; last_name: string } };

export default function App() {
  const [boot, setBoot] = useState<Boot>();
  const [fail, setFail] = useState("");
  const [lang, setLang] = useState<Lang>("uz");
  const [tab, setTab] = useState<Tab>("shop");
  const [open, setOpen] = useState<number | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [adminDeep, setAdminDeep] = useState(false);
  const [pay, setPayRaw] = useState<PayType>("cash");
  const [cart, setCart] = useState<Cart>({});
  // Staff who are not signed in yet arrive through the bot's /admin button.
  const [panel, setPanel] = useState(false);
  const [payId, setPayId] = useState<number>();
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const scroll = useRef(0);

  const reload = useCallback(async () => {
    const b = await api<Boot>("/api/bootstrap");
    setBoot(b); setFail("");
  }, []);
  const start = useCallback(() => { setFail(""); reload().catch((e) => setFail(e.message)); }, [reload]);

  useEffect(() => {
    const w = wa();
    // The shop has one look, black and silver, whatever theme Telegram itself uses.
    try { w?.setHeaderColor?.("#0a0b0d"); w?.setBackgroundColor?.("#0a0b0d"); w?.setBottomBarColor?.("#16181c"); } catch {}
    w?.ready?.(); w?.expand?.();
    try { w?.disableVerticalSwipes?.(); } catch {}
    setLang(store.get<Lang>("lang", w?.initDataUnsafe?.user?.language_code === "ru" ? "ru" : "uz"));
    setCart(store.get<Cart>("cart", {}));
    setPayRaw(store.get<PayType>("pay", "cash"));
    const query = new URLSearchParams(location.search);
    if (query.has("panel")) { setPanel(true); setTab("admin"); }
    if (Number(query.get("pay"))) { setPayId(Number(query.get("pay"))); setTab("orders"); }
    start();
  }, [start]);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const ready = !!boot;
  useEffect(() => { if (ready) send("/api/lang", "PUT", { lang }).catch(() => {}); }, [ready, lang]);
  useEffect(() => { if (open === null) window.scrollTo(0, scroll.current); else window.scrollTo(0, 0); }, [open]);
  useEffect(() => { scroll.current = 0; window.scrollTo(0, 0); }, [tab, checkout]);

  const toast = useCallback((s: string) => { setMsg(s); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(""), 3500); }, []);
  const setPay = useCallback((p: PayType) => { buzz(); setPayRaw(p); store.set("pay", p); }, []);
  const setQty = useCallback((id: number, n: number) => {
    buzz();
    setCart((c) => { const next = { ...c }; if (n <= 0) delete next[id]; else next[id] = Math.min(n, 20); store.set("cart", next); return next; });
  }, []);
  const clearCart = useCallback(() => { setCart({}); store.set("cart", {}); }, []);
  const go = useCallback((x: Tab) => { buzz(); scroll.current = 0; setOpen(null); setCheckout(false); setAdminDeep(false); setTab(x); }, []);
  const closeProduct = useCallback(() => setOpen(null), []);
  const closeCheckout = useCallback(() => setCheckout(false), []);

  const t = DICT[lang];
  const ctx = useMemo<Ctx | null>(() => boot && {
    t, lang, settings: boot.settings, products: boot.products, user: boot.user, pay, setPay, cart, setQty, clearCart, toast, reload,
  } || null, [boot, t, lang, pay, setPay, cart, setQty, clearCart, toast, reload]);

  if (fail === "auth") return <main className="app"><Empty icon={<Send size={44} />} title={t.openTg} hint={t.openTgHint} /></main>;
  if (fail) return <main className="app"><Empty icon={<WifiOff size={44} />} title={t.loadFail} hint={fail === "net" ? t.e_net : undefined} action={t.retry} onAction={start} /></main>;
  if (!ctx || !boot) return (
    <main className="app stack" aria-busy="true">
      <div className="brand"><Logo /></div>
      <div className="sk" style={{ height: 52 }} />
      <div className="grid">{[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 250 }} />)}</div>
    </main>
  );

  const count = boot.products.reduce((s, p) => s + (p.in_stock ? cart[p.id] ?? 0 : 0), 0);
  const product = open === null ? undefined : boot.products.find((p) => p.id === open);
  const deep = !!product || checkout || adminDeep;
  const TABS: [Tab, string, React.ReactNode][] = [
    ["shop", t.shop, <House key="i" size={23} />], ["cart", t.cart, <ShoppingBag key="i" size={23} />], ["orders", t.orders, <Package key="i" size={23} />],
    ...(boot.staff || panel ? [["admin", t.admin, <Settings2 key="i" size={23} />] as [Tab, string, React.ReactNode]] : []),
  ];

  return (
    <AppCtx.Provider value={ctx}>
      <main className={`app${deep ? " deep" : ""}`}>
        {product ? <ProductView p={product} onOpen={setOpen} onBack={closeProduct} onCart={() => go("cart")} />
          : checkout ? <Checkout onBack={closeCheckout} onOrders={() => go("orders")} />
          : tab === "shop" ? <Shop onOpen={(id) => { buzz(); scroll.current = window.scrollY; setOpen(id); }}
              onLang={() => { const l = lang === "uz" ? "ru" : "uz"; setLang(l); store.set("lang", l); }} />
          : tab === "cart" ? <CartView onShop={() => go("shop")} onCheckout={() => setCheckout(true)} />
          : tab === "orders" ? <Orders payId={payId} onShop={() => go("shop")} />
          : <Admin onDeep={setAdminDeep} />}
      </main>
      {!deep && (
        <nav className="tabs"><div>
          {TABS.map(([k, label, icon]) => (
            <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>
              {icon}{label}{k === "cart" && count > 0 && <span className="dot">{count}</span>}
            </button>
          ))}
        </div></nav>
      )}
      {msg && <div className="toast" role="status">{msg}</div>}
    </AppCtx.Provider>
  );
}
