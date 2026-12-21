// Runs the app without any keys: in-memory Postgres, a stand-in for the Telegram API, and `next dev`.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const pg = new PGLiteSocketServer({ db: await PGlite.create(), port: 5433, host: "127.0.0.1" });
await pg.start();
createServer((req, res) => {
  let size = 0;
  const chunks = [];
  req.on("data", (c) => { size += c.length; chunks.push(c); }).on("end", () => {
    const json = req.headers["content-type"]?.includes("json");
    console.log(`[telegram] ${req.url.split("/").pop()} ${size}B ${json ? Buffer.concat(chunks) : "(fayllar)"}`);
    res.setHeader("content-type", "application/json");
    res.end('{"ok":true,"result":{}}');
  });
}).listen(5434, "127.0.0.1");

const env = { ...process.env, DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:5433/postgres?sslmode=disable", DB_MAX: "1",
  TELEGRAM_API: "http://127.0.0.1:5434", BOT_TOKEN: "1:local", ADMIN_IDS: process.env.ADMIN_IDS ?? "1", OWNER_CODE: "local-code", DEV_USER_ID: process.env.DEV_USER_ID ?? "1", WEBHOOK_SECRET: "local", CRON_SECRET: "local" };
const next = spawn("npx", ["next", ...(process.env.LOCAL_START ? ["start"] : ["dev"]), "-p", "3000"], { env, stdio: "inherit" });
next.on("exit", (c) => process.exit(c ?? 0));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => next.kill(s));
