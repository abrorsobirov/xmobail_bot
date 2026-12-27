// Saves a phone from lib/phone3d.ts as a 3D file for shot.py: `node scripts/shots/export.mjs iphone-18-pro galaxy-s26-ultra` writes <id>.glb here.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const dir = mkdtempSync(join(tmpdir(), "shots-")), copy = resolve("lib/_export.ts");
// shot.py tells the materials apart by name, which the page itself does not need.
writeFileSync(copy, readFileSync("lib/phone3d.ts", "utf8").replace("const k = kit(m, hex), outer", "const k = kit(m, hex); for (const [n, x] of Object.entries(k)) for (const y of [x].flat()) y.name = n; const outer"));
writeFileSync(join(dir, "e.ts"), `import { buildPhone, loadArt } from ${JSON.stringify(copy)}; import { MODELS } from ${JSON.stringify(resolve("lib/models"))}; import { GLTFExporter } from ${JSON.stringify(resolve("node_modules/three/examples/jsm/exporters/GLTFExporter.js"))};
window.save = async (art, id) => { await loadArt(art); const m = MODELS.find((x) => x.id === id), b = new Uint8Array(await new GLTFExporter().parseAsync(buildPhone(m, m.shades[0][1]).group, { binary: true })); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };`);
try { execFileSync("npx", ["--yes", "esbuild", join(dir, "e.ts"), "--bundle", "--minify", "--log-level=error", `--outfile=${join(dir, "b.js")}`], { stdio: "inherit" }); } finally { rmSync(copy); }
const browser = await chromium.launch(), page = await browser.newPage();
await page.setContent('<body style="font-family:Inter,sans-serif">.</body>');
await page.addScriptTag({ path: join(dir, "b.js") });
const art = Object.fromEntries(["earth", "glow"].map((n) => [n, `data:image/webp;base64,${readFileSync(`public/site/3d/${n}.webp`, "base64")}`]));
for (const id of process.argv.slice(2)) writeFileSync(`${id}.glb`, Buffer.from(await page.evaluate(([a, i]) => save(a, i), [art, id]), "base64"));
await browser.close();
