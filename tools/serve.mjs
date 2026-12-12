// app/ 폴더를 http://localhost:8080 으로 여는 아주 작은 서버. 설치할 것 없이 Node만 있으면 Windows·Mac·Linux에서 똑같이 돈다.
// 사용: npm run serve   (포트를 바꾸려면 PORT=3000 npm run serve, Windows PowerShell은 $env:PORT=3000; npm run serve)
//       npm start       (켜고 브라우저도 자동으로 열기. Windows에서는 실행하기.bat가 이걸 써요)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "app");
const port = Number(process.env.PORT) || 8080;
const url = `http://localhost:${port}`;
const wantOpen = process.argv.includes("--open");
let ver = "";
try { ver = (/APP_VER\s*=\s*"([^"]+)"/.exec(fs.readFileSync(path.join(root, "js", "main.js"), "utf8")) || [])[1] || ""; } catch {}

// 브라우저 열기. 열지 못하면(화면이 없는 환경 등) 주소만 알려 주고 서버는 그대로 돌아요.
function openBrowser() {
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    const p = spawn(cmd, args, { stdio: "ignore", detached: true });
    p.on("error", () => console.log(`브라우저를 직접 열어 주세요: ${url}`));
    p.unref();
  } catch { console.log(`브라우저를 직접 열어 주세요: ${url}`); }
}
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".mp3": "audio/mpeg", ".wav": "audio/wav",
};

const server = http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400).end("Bad request"); return; }
  let file = path.join(root, rel);
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end("Forbidden"); return; }
  fs.stat(file, (err, st) => {
    if (!err && st.isDirectory()) file = path.join(file, "index.html");
    fs.readFile(file, (e, buf) => {
      if (e) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found"); return; }
      res.writeHead(200, { "content-type": types[path.extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" });
      res.end(buf);
    });
  });
});

server.on("error", e => {
  if (e.code !== "EADDRINUSE") { console.error(e.message); process.exit(1); }
  const busy = () => { console.error(`포트 ${port}번을 이미 쓰고 있어요. 다른 창에서 켠 서버를 끄거나 PORT=3000 처럼 다른 번호로 켜 보세요.`); process.exit(1); };
  if (!wantOpen) busy();
  // 이미 이 앱을 켜 둔 경우에는 새로 켜지 않고 브라우저만 열어요(서버는 파일을 그때그때 읽어서 방금 받은 최신판이 바로 보여요).
  http.get(url, res => {
    let body = "";
    res.setEncoding("utf8");
    res.on("data", d => { if (body.length < 20000) body += d; });
    res.on("end", () => {
      if (!body.includes("js/main.js")) busy();
      console.log(`이미 켜져 있어서 브라우저만 열었어요: ${url}`);
      openBrowser();
      setTimeout(() => process.exit(0), 500);
    });
  }).on("error", busy);
});
server.listen(port, () => {
  console.log(`열렸어요: ${url}${ver ? `   (앱 판 ${ver})` : ""}   (끄려면 Ctrl+C)`);
  if (wantOpen) openBrowser();
});
