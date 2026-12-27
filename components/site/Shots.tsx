import type { Lang } from "@/lib/i18n";
import type { Model } from "@/lib/models";
import "./shots.css";

const TEXT = {
  uz: { camera: "kamerasi yaqindan", pair: "oldi va orqasi" },
  ru: { camera: "камера вблизи", pair: "спереди и сзади" },
};
const PHONE = { Apple: "iPhone 18 Pro", Samsung: "Galaxy S26 Ultra" };

/** Two large rendered pictures that open a brand's section. How they are made is written in scripts/shots/README.md. */
export function Shots({ brand, lang }: { brand: Model["brand"]; lang: Lang }) {
  const t = TEXT[lang], file = `/site/shots/${brand.toLowerCase()}`, name = PHONE[brand];
  return (
    <div className="shots">
      <figure><img src={`${file}-camera.webp`} alt="" width={1600} height={1067} loading="lazy" /><figcaption><b>{name}</b> {t.camera}</figcaption></figure>
      <figure><img src={`${file}-pair.webp`} alt="" width={1000} height={1037} loading="lazy" /><figcaption><b>{name}</b> {t.pair}</figcaption></figure>
    </div>
  );
}
