import { handler, HttpError, need } from "@/lib/http";
import { login, logout, needsSetup, ownerIds, setPasswords, staffOf } from "@/lib/staff";

export const GET = handler(async (_req, { user }) => {
  const s = await staffOf(user.id);
  return { role: s?.unlocked ? s.role : null, setup: (await ownerIds()).includes(user.id) && (await needsSetup()) };
});

export const POST = handler(async (req, { user }) => {
  const b = await req.json();
  if (b.action === "login") { need(typeof b.password === "string" && b.password.length <= 100); return { role: await login(user, b.password) }; }
  if (b.action === "logout") { await logout(user.id); return { role: null }; }
  need(b.action === "set");
  for (const k of ["admin", "cashier"]) need(b[k] === undefined || typeof b[k] === "string");
  if (await needsSetup()) {
    if (!(await ownerIds()).includes(user.id)) throw new HttpError(403, "forbidden");
    need(b.admin && b.cashier, "short");
  } else {
    const s = await staffOf(user.id);
    if (s?.role !== "admin" || !s.unlocked) throw new HttpError(403, "locked");
  }
  await setPasswords(user, { admin: b.admin || undefined, cashier: b.cashier || undefined });
  return { role: "admin" };
});
