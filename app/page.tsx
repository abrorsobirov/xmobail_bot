import type { Metadata } from "next";
import { Gate } from "@/components/site/Gate";
import { Landing } from "@/components/site/Landing";
import { SITE } from "@/lib/site-text";

// Prices and contacts on the landing page follow the shop within five minutes.
export const revalidate = 300;
export const metadata: Metadata = { title: SITE.uz.title, description: SITE.uz.desc, alternates: { canonical: "/", languages: { uz: "/", ru: "/ru" } } };
/** Telegram gets the shop, an ordinary browser gets the landing page. */
export default function Page() { return <Gate><Landing lang="uz" /></Gate>; }
