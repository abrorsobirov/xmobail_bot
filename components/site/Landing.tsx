import qrcode from "qrcode-generator";
import { ChevronDown } from "lucide-react";
import { getProducts, getSettings } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import { isModel, MODELS } from "@/lib/models";
import { BOT, type Product, type Settings } from "@/lib/shared";
import { SHOP, SITE } from "@/lib/site-text";
import { Calc, Docs, Opening } from "./Parts";
import { Shots } from "./Shots";
import { Viewer, type Offer } from "./Viewer";
import "./site.css";

const X = () => <svg viewBox="325 210 382 312" aria-hidden><path d="M325 210H460L583 362 450 522H325L447 366ZM568 210H707L585 358 519 272ZM585 372 705 522H580L521 450Z" /></svg>;

/** Cheapest price in the shop now for each model on the page. */
function offersFrom(products: Product[]) {
  const out: Record<string, Offer> = {};
  for (const p of products) {
    if (!p.in_stock || p.category !== "phones") continue;
    const m = MODELS.find((x) => isModel(x, p.name));
    if (m && !(out[m.id]?.cash <= p.price_cash)) out[m.id] = { cash: p.price_cash, inst: p.price_installment };
  }
  return out;
}
function qr(link: string) {
  const q = qrcode(0, "M"); q.addData(link); q.make();
  const n = q.getModuleCount(); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  return { size: n + 4, d };
}

export async function Landing({ lang }: { lang: Lang }) {
  const t = SITE[lang], bot = `https://t.me/${BOT}`;
  let products: Product[] = [], settings: Partial<Settings> = {};
  // The page must open even when the shop's database does not answer; prices then stay in the bot.
  if (process.env.DATABASE_URL) try { [products, settings] = await Promise.all([getProducts(), getSettings()]); } catch (e) { console.error("landing", e); }
  const currency = settings.currency || "₽", offers = offersFrom(products), code = qr(bot);
  const phone = settings.phone || SHOP.phone, address = settings.pickup_address || SHOP.address, hours = SHOP.hours;
  return (
    <div className="site" lang={lang}>
      <a className="skip" href="#apple">{t.skip}</a>
      <header className="top"><div>
        <a className="name" href="#top" aria-label="xmobail"><span><X />mobail</span></a>
        <nav><a href="#apple">iPhone</a><a href="#samsung">Samsung</a><a href="#pay">{t.navPay}</a><a href="#docs">{t.navDocs}</a><a href="#contact">{t.navContact}</a></nav>
        <a className="lng" href={lang === "uz" ? "/ru" : "/"} hrefLang={lang === "uz" ? "ru" : "uz"} lang={lang === "uz" ? "ru" : "uz"}>{t.other}</a>
        <a className="cta s" href={bot} aria-label={t.open}><span className="wide">{t.open}</span><span className="slim">{t.openShort}</span></a>
      </div></header>
      <main>
        <section className="hero" id="top">
          <Opening label="xmobail" />
          <div className="wrap">
            <h1>{t.h1}</h1>
            <div className="offer"><p>{t.hero}</p><a className="cta" href={bot}>{t.heroCta}</a></div>
          </div>
        </section>

        <section className="grey" id="apple"><div className="wrap">
          <div className="head"><h2>{t.apple}</h2><p>{t.appleSub}</p></div>
          <Shots brand="Apple" lang={lang} />
          <Viewer brand="Apple" lang={lang} currency={currency} offers={offers} bot={bot} />
        </div></section>

        <section className="black" id="samsung"><div className="wrap">
          <div className="head mid"><h2>{t.samsung}</h2><p>{t.samsungSub}</p></div>
          <Shots brand="Samsung" lang={lang} />
          <Viewer brand="Samsung" lang={lang} currency={currency} offers={offers} bot={bot} />
          <p className="fine">{t.art}</p>
        </div></section>

        <section className="light" id="pay"><div className="wrap two-col">
          <div className="head"><h2>{t.pay}</h2><p>{t.paySub}</p><p className="fine">{t.payNote}</p></div>
          <Calc lang={lang} currency={currency} />
        </div></section>

        <section className="white" id="docs"><div className="wrap">
          <div className="head"><h2>{t.docs}</h2><p>{t.docsSub}</p></div>
          <Docs lang={lang} />
          <h2 className="next">{t.how}</h2>
          <ol className="steps4">{t.steps.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol>
        </div></section>

        <section className="light"><div className="wrap two-col">
          <div><h2>{t.more}</h2><dl className="more">{[[t.used, t.usedT], [t.acc, t.accT], [t.repair, t.repairT]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>
          <div><h2>{t.faq}</h2><div className="faq">{t.qa.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown size={22} aria-hidden /></summary><p>{a}</p></details>)}</div></div>
        </div></section>

        <section className="black place" id="contact"><div className="wrap">
          <img src="/site/sign.webp" alt="Х Мобайл: телефоны, аксессуары, ремонт" width={1100} height={1956} loading="lazy" />
          <div><h2>{t.contact}</h2><dl>
            <div><dt>{t.address}</dt><dd>{address ? <>{address}<br /><a href={`https://yandex.ru/maps/?text=${encodeURIComponent(address)}`}>{t.map}</a></> : <span className="soon">{t.soonAddress}</span>}</dd></div>
            <div><dt>{t.phone}</dt><dd>{phone ? <a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a> : <span className="soon">{t.soonPhone}</span>}</dd></div>
            <div><dt>{t.hours}</dt><dd>{hours || <span className="soon">{t.soonHours}</span>}</dd></div>
          </dl></div>
        </div></section>

        <section className="grey end"><div className="wrap">
          <div><h2>{t.end}</h2><p>{t.endSub}</p><a className="cta" href={bot}>{t.heroCta}</a></div>
          <figure><svg viewBox={`0 0 ${code.size} ${code.size}`} role="img" aria-label={`QR: ${bot}`} shapeRendering="crispEdges"><path d={code.d} /></svg><figcaption>{t.scan}</figcaption></figure>
        </div></section>
      </main>
      <footer><div className="wrap"><p>{t.legal}</p><p>xmobail, {new Date().getFullYear()}</p></div></footer>
    </div>
  );
}
