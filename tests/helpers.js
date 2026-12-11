/* tests/helpers.js — 앱을 jsdom에 띄우는 하네스. 빌드 없이 index.html의 스크립트를 그대로 넣어 실행한다.
   boot({storage}) → {w, d, T, click, sleep, errors, run}. storage를 주면 저장된 기록이 있는 상태로 시작한다. */
"use strict";
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const BASE = path.join(__dirname, "..", "app") + "/";
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function boot(opt = {}) {
  let html = fs.readFileSync(BASE + "index.html", "utf8").replace(/<link[^>]*(fonts|preconnect|pretendard)[^>]*>/g, "");
  html = html.replace(/<script src="(js\/[^"?]+)(?:\?[^"]*)?"><\/script>/g, (m, f) => "<script>" + fs.readFileSync(BASE + f, "utf8") + "\n</script>");
  html = html.replace(/<link rel="stylesheet" href="css\/app\.css[^"]*">/, "");
  const errors = [];
  const dom = new JSDOM(html, {
    runScripts: "dangerously", pretendToBeVisual: true, url: "https://recall.test/",
    beforeParse(w) {
      if (opt.storage) w.localStorage.setItem("gb-recall.v1", JSON.stringify(opt.storage));
      w.fetch = u => {
        try { const t = fs.readFileSync(BASE + String(u).split("?")[0], "utf8"); return Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(t)) }); }
        catch (e) { return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(e) }); }
      };
      w.speechSynthesis = { speak() {}, cancel() {}, getVoices: () => [] };
      w.SpeechSynthesisUtterance = function () {};
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.scrollTo = () => {};
      
      w.addEventListener("error", e => errors.push(e.message));
      w.console.error = (...a) => errors.push(a.join(" "));
    }
  });
  const w = dom.window, d = w.document;
  for (let i = 0; i < 40 && !d.querySelector("#main h1"); i++) await sleep(50);
  await sleep(100);
  const T = sel => { const e = d.querySelector(sel); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; };
  const click = async (sel, ms = 40) => { const e = typeof sel === "string" ? d.querySelector(sel) : sel; if (!e) throw new Error("없음: " + sel); e.click(); await sleep(ms); };
  const run = code => w.eval(code);
  return { w, d, T, click, sleep, errors, run, close: () => w.close() };
}
module.exports = { boot, sleep, BASE };
