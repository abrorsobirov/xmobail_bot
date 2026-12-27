// Draws the small pictures of every phone in lib/models.ts for the landing page: public/site/m/<id>.webp.
// Run after changing lib/models.ts or lib/phone3d.ts: `node scripts/thumbs.mjs [id ...]`. Needs Playwright with Chromium, and esbuild through npx.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const dir = mkdtempSync(join(tmpdir(), "thumbs-")), out = resolve("public/site/m"), only = process.argv.slice(2);
mkdirSync(out, { recursive: true });
writeFileSync(join(dir, "e.ts"), `import { createStage, loadArt } from ${JSON.stringify(resolve("lib/phone3d"))}; import { MODELS } from ${JSON.stringify(resolve("lib/models"))}; Object.assign(window, { createStage, loadArt, MODELS });`);
execFileSync("npx", ["--yes", "esbuild", join(dir, "e.ts"), "--bundle", "--minify", "--log-level=error", `--outfile=${join(dir, "b.js")}`], { stdio: "inherit", env: { ...process.env, NODE_PATH: resolve("node_modules") } });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.setContent('<body style="font-family:Inter,sans-serif"><canvas style="width:150px;height:190px"></canvas>');
await page.addScriptTag({ path: join(dir, "b.js") });
const art = Object.fromEntries(["earth", "glow"].map((n) => [n, `data:image/webp;base64,${readFileSync(`public/site/3d/${n}.webp`, "base64")}`]));
const ids = await page.evaluate(async (art) => { await loadArt(art); window.stage = createStage(document.querySelector("canvas"), { still: true }); return MODELS.map((m) => m.id); }, art);
for (const id of ids) {
  if (only.length && !only.includes(id)) continue;
  const url = await page.evaluate(async (id) => {
    const m = MODELS.find((x) => x.id === id), gl = document.querySelector("canvas"), c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = 360; c.height = 380;
    const shot = async (view, extra) => { stage.still(view, extra); return createImageBitmap(gl); };
    stage.show(m, m.shades[0][1], false);
    if (m.fold === "book") g.drawImage(await shot("back", { yaw: Math.PI + 0.5 }), 30, 0);
    else { g.drawImage(await shot("front", { yaw: 0.35 }), 78, 0); g.drawImage(await shot("back", { yaw: Math.PI + 0.35 }), -18, 0); }
    return c.toDataURL("image/webp", 0.82);
  }, id);
  writeFileSync(join(out, `${id}.webp`), Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
console.log(`${ids.length} models`);
