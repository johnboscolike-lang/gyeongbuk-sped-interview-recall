/* tests/layout.mjs — 실제 브라우저(헤드리스 크롬)로 좁은 휴대폰 폭에서 화면을 띄워 글자 넘침·겹침·버튼 가림을 찾는다.
   jsdom은 배치를 계산하지 않으므로 따로 돈다. 사용: CHROME=/path/to/chrome npm run layout
   결과: tests/layout/*.png 스크린샷과 문제 목록. 문제가 있으면 exit 1.
   크롬이 없는 곳에서는 배포된 주소의 dev/check.html을 브라우저로 열어 같은 검사를 볼 수 있다. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..", "app");
const OUT = path.join(HERE, "layout");
const findLocal = () => {
  const base = path.join(ROOT, "..", ".cache", "chrome-headless-shell");
  if (!fs.existsSync(base)) return null;
  for (const v of fs.readdirSync(base)) {
    const p = path.join(base, v, "chrome-headless-shell-linux64", "chrome-headless-shell");
    if (fs.existsSync(p)) return p;
  }
  return null;
};
const CHROME = process.env.CHROME || ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(p => fs.existsSync(p)) || findLocal();
if (!CHROME) { console.log("크롬을 찾지 못해 배치 검사를 건너뜀 (CHROME 환경변수로 경로를 줄 수 있음)"); process.exit(0); }

const ctx = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "dev", "screens.js"), "utf8") + ";this.S=DEV_SCREENS", ctx);
const SCREENS = ctx.S;
const CHECK_SRC = fs.readFileSync(path.join(ROOT, "dev", "layout-check.js"), "utf8");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };
const srv = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (f.endsWith("/")) f += "index.html";
  fs.readFile(f, (e, b) => {
    if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { "content-type": (TYPES[path.extname(f)] || "application/octet-stream") + "; charset=utf-8" });
    r.end(b);
  });
}).listen(0);
const URL0 = `http://127.0.0.1:${srv.address().port}/`;
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, args: ["--no-sandbox", "--font-render-hinting=none"] });
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
for (const [w, h] of [[360, 780], [412, 900]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(URL0, { waitUntil: "networkidle0" });
  await page.waitForFunction("typeof CARDS!=='undefined'&&CARDS.length>0&&QS.length>0");
  await page.evaluate(CHECK_SRC + ";window.layoutCheck=layoutCheck");
  for (const [name, code] of SCREENS) {
    await page.evaluate(code);
    await wait(380);
    const probs = await page.evaluate("layoutCheck()");
    await page.screenshot({ path: path.join(OUT, `${w}-${name}.png`), fullPage: true });
    if (probs.length) { bad += probs.length; console.log(`✗ ${w}px ${name}`); probs.slice(0, 8).forEach(p => console.log("   " + p)); }
    else console.log(`✓ ${w}px ${name}`);
  }
  await page.close();
}
await browser.close();
srv.close();
console.log(bad ? `문제 ${bad}개` : "배치 문제 없음");
process.exit(bad ? 1 : 0);
