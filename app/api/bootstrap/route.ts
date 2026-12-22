import { getProducts, getSettings } from "@/lib/db";
import { handler } from "@/lib/http";
import { staffOf } from "@/lib/staff";
export const GET = handler(async (_req, { user }) => {
  const s = await getSettings();
  // Customers get the SBP number from /api/pay, and only when they owe something; the admin's form reads its own copy.
  const settings = { ...s, sbp: !!s.sbp_phone, sbp_phone: "", sbp_bank: "", sbp_name: "" };
  return { products: await getProducts(), settings, staff: !!(await staffOf(user.id)), user: { first_name: user.first_name ?? "", last_name: user.last_name ?? "" } };
});
