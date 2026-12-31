// Renderiza quadros da cena 3D no Chromium headless.
// Teste:    node render.mjs --shot londres --t 0.5 --w 270 --h 480 --out /tmp/x.jpg [--only 01,06] [--skip 07]
// Produção: node render.mjs --plan plano.json   (plano: {w,h,outdir,tomadas:[{nome,frames,dur,dir}]})
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
import http from "http"; import fs from "fs"; import path from "path"; import url from "url";
const dir = path.dirname(url.fileURLToPath(import.meta.url));
const A = {}; process.argv.slice(2).forEach((v, i, a) => { if (v.startsWith("--")) A[v.slice(2)] = a[i + 1] && !a[i + 1].startsWith("--") ? a[i + 1] : true; });
const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg" };
const srv = http.createServer((q, r) => {
  const f = path.join(dir, decodeURIComponent(q.url.split("?")[0]));
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(f).pipe(r);
}).listen(0);
const port = srv.address().port;
const plan = A.plan ? JSON.parse(fs.readFileSync(A.plan, "utf8")) : null;
const w = +(plan?.w || A.w || 540), h = +(plan?.h || A.h || 960);
const qs = new URLSearchParams({ w, h }); if (A.tema || plan?.tema) qs.set("tema", A.tema || plan.tema); if (A.mb) qs.set("mb", A.mb); if (A.only) qs.set("only", A.only); if (A.skip) qs.set("skip", A.skip);
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on("console", m => { if (m.type() === "warning" || m.type() === "error") console.log("[page]", m.text()); });
page.on("pageerror", e => console.log("[pageerror]", e.message));
await page.goto(`http://127.0.0.1:${port}/index.html?${qs}`);
await page.waitForFunction(() => window.ready || window.bootError, null, { timeout: 300000 });
const be = await page.evaluate(() => window.bootError); if (be) { console.log("BOOT ERROR", be); process.exit(1); }
console.log("stats", JSON.stringify(await page.evaluate(() => window.ctx.stats)));
async function one(nome, t, dur, frame, out) {
  await page.evaluate(([n, t, d, f]) => window.renderFrame(n, t, d, f), [nome, t, dur, frame]);
  const data = await page.evaluate(() => window.grab(.92));
  fs.writeFileSync(out, Buffer.from(data.split(",")[1], "base64"));
}
if (plan) {
  for (const tm of plan.tomadas) {
    const od = path.join(plan.outdir, tm.dir); fs.mkdirSync(od, { recursive: true });
    const t0 = Date.now();
    for (let k = 0; k < tm.frames; k++) {
      const f = path.join(od, String(k).padStart(4, "0") + ".jpg");
      if (fs.existsSync(f) && !A.force) continue;
      await one(tm.nome, tm.frames > 1 ? k / (tm.frames - 1) : 0, tm.dur, k, f);
    }
    console.log("ok", tm.dir, tm.nome, tm.frames, "quadros", ((Date.now() - t0) / 1000).toFixed(0) + "s");
  }
} else {
  const t0 = Date.now();
  await one(A.shot || "deserto", +(A.t || 0), +(A.dur || 4), 0, A.out || "/tmp/cena3d.jpg");
  console.log("ok", A.out || "/tmp/cena3d.jpg", ((Date.now() - t0) / 1000).toFixed(1) + "s");
  console.log("stats", JSON.stringify(await page.evaluate(() => window.ctx.stats)));
}
await browser.close(); srv.close();
