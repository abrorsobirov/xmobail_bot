import { handler, need } from "@/lib/http";
import { report, todayMoscow } from "@/lib/report";
export const GET = handler(async (req) => {
  const date = new URL(req.url).searchParams.get("date") ?? todayMoscow();
  need(/^20\d\d-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)));
  return report(date);
}, { admin: true });
