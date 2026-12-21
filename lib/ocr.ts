import path from "node:path";
import { createWorker } from "tesseract.js";
import { nameInText } from "./names";

export type AminaCheck = "match" | "differ" | "unread";

async function read(image: Buffer): Promise<string> {
  const worker = await createWorker(["rus", "eng"], 1, { langPath: path.join(process.cwd(), "ocr"), cacheMethod: "none", gzip: true });
  try { return (await worker.recognize(image)).data.text; } finally { await worker.terminate(); }
}

/** Helps the cashier, never decides: anything uncertain is reported as such and the picture is sent along anyway. */
export async function checkScreenshot(image: Buffer, last: string, first: string): Promise<AminaCheck> {
  try {
    const text = await Promise.race([read(image), new Promise<string>((_, no) => setTimeout(() => no(new Error("ocr timeout")), 30_000))]);
    if (text.replace(/[^\p{L}]/gu, "").length < 15) return "unread";
    const result = nameInText(last, text) && nameInText(first, text) ? "match" : "differ";
    console.info("ocr:", result);
    return result;
  } catch (e) { console.error("ocr:", (e as Error).message); return "unread"; }
}
