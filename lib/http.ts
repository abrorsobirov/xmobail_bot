import { HttpError } from "./http-error";
import { staffOf } from "./staff";
import { userFrom, type TgUser } from "./telegram";
export { HttpError, need } from "./http-error";

export function handler(fn: (req: Request, ctx: { user: TgUser }) => Promise<unknown>, opts: { admin?: boolean; staff?: boolean } = {}) {
  return async (req: Request) => {
    try {
      const user = userFrom(req);
      if (!user) throw new HttpError(401, "auth");
      if (opts.admin || opts.staff) {
        const s = await staffOf(user.id);
        if (!s || (opts.admin && s.role !== "admin")) throw new HttpError(403, "forbidden");
        if (!s.unlocked) throw new HttpError(403, "locked");
      }
      return Response.json(await fn(req, { user }), { headers: { "cache-control": "no-store" } });
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.code }, { status: e.status });
      console.error(e instanceof Error ? e.message : e);
      return Response.json({ error: "server" }, { status: 500 });
    }
  };
}
