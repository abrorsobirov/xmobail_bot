import { wa } from "./client";

export type Place = { lat: number; lon: number; accuracy: number | null };
/** "denied" is the person's choice; "off" means the device could not give a position. */
export type PlaceResult = Place | "denied" | "off";

const late = (ms: number) => new Promise<"off">((ok) => setTimeout(() => ok("off"), ms));

async function viaTelegram(): Promise<PlaceResult | null> {
  const m = wa()?.initData && wa()?.isVersionAtLeast?.("8.0") ? wa().LocationManager : undefined;
  if (!m) return null;
  if (!m.isInited) await Promise.race([new Promise<void>((ok) => m.init(() => ok())), late(4000)]);
  if (!m.isInited || !m.isLocationAvailable) return null;
  return Promise.race([
    new Promise<PlaceResult>((ok) => m.getLocation((l: any) => ok(l ? { lat: l.latitude, lon: l.longitude, accuracy: l.horizontal_accuracy ?? null } : m.isAccessGranted ? "off" : "denied"))),
    late(45_000),
  ]);
}

function viaBrowser(): Promise<PlaceResult> {
  if (!navigator.geolocation) return Promise.resolve("off");
  return new Promise((ok) => navigator.geolocation.getCurrentPosition(
    (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }),
    (e) => ok(e.code === e.PERMISSION_DENIED ? "denied" : "off"),
    { enableHighAccuracy: true, timeout: 20_000, maximumAge: 60_000 },
  ));
}

export async function findPlace(): Promise<PlaceResult> {
  try { return (await viaTelegram()) ?? (await viaBrowser()); } catch { return "off"; }
}

/** After a refusal Telegram does not ask again, so the person has to allow it in the bot's settings. Needs a tap. */
export function openPlaceSettings() {
  const m = wa()?.LocationManager;
  if (m?.isInited && m.isAccessRequested && !m.isAccessGranted) { m.openSettings(); return true; }
  return false;
}
