import { saveLang } from "@/lib/db";
import { handler, need } from "@/lib/http";
/** The language picked in the app, so that the bot's reminders use it too. */
export const PUT = handler(async (req, { user }) => {
  const { lang } = await req.json();
  need(lang === "uz" || lang === "ru");
  await saveLang(user.id, lang, true);
  return { ok: true };
});
