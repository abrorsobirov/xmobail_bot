import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { db } from "./db";

let table: Promise<string> | undefined;
const load = () => (table ??= readFile(path.join(process.cwd(), "data", "tac.tsv.gz")).then((b) => gunzipSync(b).toString("utf8")).catch((e) => { table = undefined; throw e; }));

/** The first 8 digits of an IMEI name the model. What the owner typed for a code wins over the bundled list. */
export async function lookup(imei: string): Promise<{ brand: string; model: string } | null> {
  const tac = imei.slice(0, 8);
  const sql = await db();
  const [own] = await sql`select brand, model from tac_names where tac = ${tac}`;
  if (own) return { brand: own.brand, model: own.model };
  const t = await load();
  const at = t.indexOf(`\n${tac}\t`);
  if (at < 0) return null;
  const [, brand, model] = t.slice(at + 1, t.indexOf("\n", at + 1)).split("\t");
  return { brand, model };
}
