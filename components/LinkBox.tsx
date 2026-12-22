"use client";
import { useMemo } from "react";
import qrcode from "qrcode-generator";
import { Copy, Send } from "lucide-react";
import { wa } from "@/lib/client";
import { useApp, useCopy } from "./ui";

/** Lets a customer who bought in the shop open the bot on their own phone, so that it can remind them. */
export function LinkBox({ link }: { link: string }) {
  const { toast } = useApp();
  const copy = useCopy();
  const [size, path] = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(link); q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
    return [n + 6, d];
  }, [link]);
  const share = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("xmobail: to'lov eslatmalari va SBP orqali to'lash. Havolani ochib, Start ni bosing.\nНапоминания о платежах и оплата по СБП. Откройте ссылку и нажмите Start.")}`;
    try { wa().openTelegramLink(url); } catch { toast("Ochilmadi, havolani nusxalang"); }
  };
  return (
    <div className="stack">
      <p className="sm">Mijoz shu kodni telefonining kamerasi bilan ochsin va botda <b>Start</b> ni bossin. Shunda bot unga to'lov kunini eslatadi va u SBP orqali to'lay oladi.</p>
      <svg className="qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Botga ulash uchun QR kod" shapeRendering="crispEdges"><path fill="#fff" d={`M0 0h${size}v${size}H0z`} /><path fill="#000" d={path} /></svg>
      <div className="two">
        <button className="btn s" onClick={share}><Send size={18} />Yuborish</button>
        <button className="btn s alt" onClick={() => copy(link, "Havola nusxalandi")}><Copy size={18} />Nusxalash</button>
      </div>
    </div>
  );
}
