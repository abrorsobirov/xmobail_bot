import type { Metadata } from "next";
import { Landing } from "@/components/site/Landing";
import { SITE } from "@/lib/site-text";

export const revalidate = 300;
export const metadata: Metadata = { title: SITE.ru.title, description: SITE.ru.desc, alternates: { canonical: "/ru", languages: { uz: "/", ru: "/ru" } } };
export default function Page() { return <Landing lang="ru" />; }
