import { remind } from "@/lib/remind";
import { todayMoscow } from "@/lib/report";
export const maxDuration = 60;
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response(null, { status: 401 });
  // Another day can be tried only in local development.
  const day = process.env.NODE_ENV === "development" ? new URL(req.url).searchParams.get("today") : null;
  return Response.json(await remind(day ?? todayMoscow()));
}
