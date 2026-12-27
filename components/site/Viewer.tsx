"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Rotate3d } from "lucide-react";
import { colorName, money, plan } from "@/lib/shared";
import type { Lang } from "@/lib/i18n";
import { modelsOf, type Model } from "@/lib/models";
import type { Stage, View } from "@/lib/phone3d";
import { SITE } from "@/lib/site-text";

export type Offer = { cash: number; inst: number };
const VIEWS = ["front", "back", "side", "flat", "closed", "spin"] as const;
type Way = (typeof VIEWS)[number] | "";
const START = { Apple: "iphone-15-pro", Samsung: "galaxy-s26-ultra" };

/** A canvas with a phone in it. The 3D code is fetched only when the canvas comes near the screen, and draws only while it is on it. */
export function useStage(options: { sign?: boolean }, first: (s: Stage) => void, manual?: () => void) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage>(undefined), start = useRef(first), hand = useRef(manual);
  start.current = first; hand.current = manual;
  const [state, setState] = useState<"wait" | "ready" | "fail">("wait");
  const sign = !!options.sign;
  useEffect(() => {
    const c = canvas.current!;
    let dead = false, asked = false, on = false;
    const seen = new IntersectionObserver(async ([e]) => {
      on = e.isIntersecting; stage.current?.visible(on);
      if (!on || asked) return;
      asked = true;
      try {
        const { createStage } = await import("@/lib/phone3d");
        if (dead) return;
        const s = createStage(c, { sign, onManual: () => hand.current?.() });
        stage.current = s; start.current(s); s.visible(on); setState("ready");
      } catch { if (!dead) setState("fail"); }
    }, { rootMargin: "200px" });
    seen.observe(c);
    const fit = new ResizeObserver(() => stage.current?.size()); fit.observe(c);
    let from: { x: number; y: number } | undefined;
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY }; c.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!from) return; stage.current?.drag(e.clientX - from.x, e.pointerType === "touch" ? 0 : e.clientY - from.y); from = { x: e.clientX, y: e.clientY }; };
    const up = () => { from = undefined; };
    c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
    return () => { dead = true; seen.disconnect(); fit.disconnect(); for (const [k, f] of [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["pointercancel", up]] as const) c.removeEventListener(k, f as EventListener); stage.current?.free(); stage.current = undefined; };
  }, [sign]);
  return { canvas, stage, state };
}

export function Viewer({ brand, lang, currency, offers, bot }: { brand: Model["brand"]; lang: Lang; currency: string; offers: Record<string, Offer>; bot: string }) {
  const t = SITE[lang], all = useMemo(() => modelsOf(brand), [brand]);
  const [id, setId] = useState(START[brand]), [shade, setShade] = useState(0), [way, setWay] = useState<Way>("back"), [turned, setTurned] = useState(false), [group, setGroup] = useState(() => all.find((m) => m.id === START[brand])!.group);
  const m = all.find((x) => x.id === id)!, offer = offers[id], strip = useRef<HTMLDivElement>(null), series = useRef<HTMLDivElement>(null);
  // The chosen series may start beyond the edge of a phone's screen.
  useEffect(() => { const box = series.current!, on = box.querySelector<HTMLElement>("[aria-pressed=true]")!; box.scrollLeft = on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2; }, []);
  const { canvas, stage, state } = useStage({}, (s) => { s.look("back"); s.show(m, m.shades[shade][1]); }, () => { setWay(""); setTurned(true); });
  const pick = (x: Model) => {
    setId(x.id); setShade(0); setGroup(x.group);
    stage.current?.show(x, x.shades[0][1]);
    if (way === "closed" && !x.fold) setWay("front");
  };
  const look = (v: Exclude<Way, "">) => { setWay(v); if (v === "spin") stage.current?.spin(true); else stage.current?.look(v as View); };
  const groups = [...new Set(all.map((x) => x.group))];
  const n = (x: number) => String(x).replace(".", ",");
  return (
    <div className={`vw ${brand === "Apple" ? "ap" : "sm"}`}>
      <div className="stage">
        <canvas ref={canvas} role="img" aria-label={`${m.name}, ${colorName(m.shades[shade][0], lang)}, 3D`} />
        {state !== "ready" && <img className="still" src={`/site/m/${m.id}.webp`} alt="" width={360} height={380} />}
        {state === "ready" && <p className={`hint${turned ? " gone" : ""}`} aria-hidden><Rotate3d size={18} />{t.drag}</p>}
        {state === "fail" && <p className="hint" role="status">{t.no3d}</p>}
      </div>
      <div className="pickm">
        <div className="tabsm" ref={series} role="group" aria-label={t.series}>
          {groups.map((g) => <button key={g} aria-pressed={g === group} onClick={() => { setGroup(g); strip.current?.scrollTo({ left: 0 }); }}>{brand === "Apple" ? (g === "SE" ? "SE, 8, 7" : `iPhone ${g}`) : g}</button>)}
        </div>
        <div className="strip" ref={strip} role="group" aria-label={t.models}>
          {all.filter((x) => x.group === group).map((x) => (
            <button key={x.id} aria-pressed={x.id === id} onClick={() => pick(x)}>
              <img src={`/site/m/${x.id}.webp`} alt="" width={360} height={380} loading="lazy" />
              <span>{x.name.replace(/^Galaxy /, "")}</span>{offers[x.id] && <em>{t.inShop}</em>}
            </button>
          ))}
        </div>
      </div>
      <div className="side">
        <h3 aria-live="polite">{m.name}</h3>
        <div className="sw" role="group" aria-label={t.colors}>
          {m.shades.map(([key, hex], i) => <button key={key} aria-pressed={i === shade} aria-label={colorName(key, lang)} title={colorName(key, lang)} style={{ "--c": hex } as React.CSSProperties} onClick={() => { setShade(i); stage.current?.show(m, hex, false); }} />)}
          <span>{colorName(m.shades[shade][0], lang)}</span>
        </div>
        <div className="ways" role="group" aria-label={t.views}>
          {VIEWS.filter((v) => v !== "closed" || m.fold).map((v) => <button key={v} aria-pressed={way === v} disabled={state !== "ready"} onClick={() => look(v)}>{t[`v_${v}`]}</button>)}
        </div>
        <dl className="spec">
          <div><dt>{t.screen}</dt><dd>{n(m.inch)}<small> {t.inch}</small></dd></div>
          {m.cover && <div><dt>{t.cover}</dt><dd>{n(m.cover)}<small> {t.inch}</small></dd></div>}
          <div><dt>{t.camera}</dt><dd>{m.mp}<small> {t.mp}</small></dd></div>
          <div><dt>{t.year}</dt><dd>{m.year}</dd></div>
        </dl>
        <div className="deal">
          {offer ? <p><b>{t.inShop}.</b> {t.cash} {money(offer.cash, currency)}. {t.inst} {money(plan(offer.inst).down, currency)} + {money(plan(offer.inst).monthly, currency)} × 3</p> : <p>{t.ask}</p>}
          <a className="cta" href={bot}>{t.order}</a>
        </div>
      </div>
    </div>
  );
}
