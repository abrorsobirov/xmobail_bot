import { getProducts, getSettings } from "@/lib/db";
import { handler } from "@/lib/http";
import { staffOf } from "@/lib/staff";
export const GET = handler(async (_req, { user }) => ({
  products: await getProducts(), settings: await getSettings(), staff: !!(await staffOf(user.id)),
  user: { first_name: user.first_name ?? "", last_name: user.last_name ?? "" },
}));
