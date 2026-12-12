/* tests/launch.test.js — 켜는 방법. 작은 서버와 Windows 실행 파일(실행하기.bat)이 약속대로 움직이는지 본다. */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const net = require("net");
const http = require("http");
const { spawn } = require("child_process");
const ROOT = path.join(__dirname, "..");

const freePort = () => new Promise((res, rej) => {
  const s = net.createServer();
  s.on("error", rej);
  s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); });
});
const get = (port, p) => new Promise((res, rej) => {
  http.get({ port, path: p, host: "127.0.0.1" }, r => {
    let b = ""; r.setEncoding("utf8"); r.on("data", d => b += d); r.on("end", () => res({ status: r.statusCode, body: b, headers: r.headers }));
  }).on("error", rej);
});
const start = (port, args = []) => new Promise((res, rej) => {
  const p = spawn(process.execPath, [path.join(ROOT, "tools", "serve.mjs"), ...args], { env: { ...process.env, PORT: String(port) } });
  let out = "";
  p.stdout.on("data", d => { out += d; if (out.includes("열렸어요")) res({ p, out: () => out }); });
  p.stderr.on("data", d => out += d);
  p.on("error", rej);
  setTimeout(() => rej(new Error("서버가 켜지지 않았어요: " + out)), 8000).unref();
});

test("작은 서버: 앱 파일을 주고, 앱 판 번호를 알려 주고, 앱 밖의 파일은 주지 않는다", async () => {
  const port = await freePort();
  const { p, out } = await start(port);
  try {
    const ver = /APP_VER = "([^"]+)"/.exec(fs.readFileSync(path.join(ROOT, "app", "js", "main.js"), "utf8"))[1];
    assert.ok(out().includes("앱 판 " + ver), out());
    const home = await get(port, "/");
    assert.strictEqual(home.status, 200);
    assert.ok(home.body.includes("js/main.js"));
    assert.strictEqual(home.headers["cache-control"], "no-store", "새로 받은 판이 바로 보이려면 캐시를 쓰지 않아야 해요");
    assert.strictEqual((await get(port, "/data/cards.json")).status, 200);
    assert.notStrictEqual((await get(port, "/..%2fpackage.json")).status, 200);
    assert.notStrictEqual((await get(port, "/%2e%2e/package.json")).status, 200);
  } finally { p.kill(); }
});

test("이미 켜져 있으면: --open으로 다시 켜도 오류 없이 브라우저만 열고 끝난다", async () => {
  const port = await freePort();
  const { p } = await start(port);
  try {
    const code = await new Promise((res, rej) => {
      const q = spawn(process.execPath, [path.join(ROOT, "tools", "serve.mjs"), "--open"], { env: { ...process.env, PORT: String(port) } });
      let out = "";
      q.stdout.on("data", d => out += d);
      q.on("exit", c => res({ c, out }));
      q.on("error", rej);
      setTimeout(() => { q.kill(); rej(new Error("끝나지 않았어요: " + out)); }, 8000).unref();
    });
    assert.strictEqual(code.c, 0, code.out);
    assert.ok(code.out.includes("이미 켜져 있어서"), code.out);
  } finally { p.kill(); }
});

test("다른 프로그램이 같은 번호를 쓰고 있으면 켜지 않고 알려 준다", async () => {
  const other = http.createServer((q, r) => r.end("다른 프로그램"));
  await new Promise(r => other.listen(0, r));
  const port = other.address().port;
  try {
    const out = await new Promise((res, rej) => {
      const q = spawn(process.execPath, [path.join(ROOT, "tools", "serve.mjs"), "--open"], { env: { ...process.env, PORT: String(port) } });
      let o = "";
      q.stderr.on("data", d => o += d); q.stdout.on("data", d => o += d);
      q.on("exit", c => res({ c, o }));
      q.on("error", rej);
      setTimeout(() => { q.kill(); rej(new Error("끝나지 않았어요: " + o)); }, 8000).unref();
    });
    assert.strictEqual(out.c, 1);
    assert.ok(out.o.includes("이미 쓰고 있어요"), out.o);
  } finally { other.close(); }
});

test("실행하기.bat: 줄바꿈 CRLF, 글자 설정이 먼저, 최신화 실패해도 열기, 앞뒤 안전장치", () => {
  const raw = fs.readFileSync(path.join(ROOT, "실행하기.bat"));
  const s = raw.toString("utf8");
  assert.ok(!/(^|[^\r])\n/.test(s), "줄바꿈은 모두 CRLF여야 해요");
  const lines = s.split("\r\n");
  assert.strictEqual(lines[0], "@echo off");
  assert.strictEqual(lines[1], "chcp 65001 >nul", "한글이 나오기 전에 글자 설정을 먼저 해야 깨지지 않아요");
  const firstKo = lines.findIndex(l => /[가-힣]/.test(l));
  assert.ok(firstKo > 1, "한글은 chcp 다음 줄부터");
  assert.ok(s.includes('cd /d "%~dp0"'), "더블클릭한 위치에서 시작");
  assert.ok(s.includes("where node"), "Node가 없을 때 안내");
  assert.ok(s.includes("git pull --ff-only"), "최신화는 안전한 빨리감기 방식만");
  assert.ok(s.includes("GIT_TERMINAL_PROMPT=0"), "로그인 입력을 기다리며 멈추지 않게");
  assert.ok(s.includes("node tools\\serve.mjs --open"));
  // 최신화 실패 뒤에도 서버를 켜는 줄이 있어야 한다(실패 시 exit 하지 않음)
  const pull = s.indexOf("git pull --ff-only"), serve = s.indexOf("node tools\\serve.mjs");
  assert.ok(serve > pull && !/exit\b/.test(s.slice(pull, serve)), "pull 실패가 서버 켜기를 막으면 안 돼요");
  // 괄호 블록 안의 echo에는 닫는 괄호를 그대로 쓰면 블록이 끊겨요
  for (const l of lines) if (/^\s+echo .*\)/.test(l)) assert.ok(/\^\)/.test(l), "괄호는 ^( ^)로: " + l);
  assert.ok(fs.readFileSync(path.join(ROOT, ".gitattributes"), "utf8").includes("*.bat text eol=crlf"));
});

test("npm start: 켜면서 브라우저도 연다", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.strictEqual(pkg.scripts.start, "node tools/serve.mjs --open");
  assert.strictEqual(pkg.scripts.serve, "node tools/serve.mjs");
});
