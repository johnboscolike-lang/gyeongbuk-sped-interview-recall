/* core.js — 상수, 저장소, 간격 반복, 화면 이동.
   모든 스크립트는 번들러 없이 전역 범위를 함께 쓴다(index.html의 script 순서대로 로드).
   새 최상위 이름을 만들 때는 다른 파일과 겹치지 않는지 먼저 확인한다. */
"use strict";

const STORE_KEY = "gb-recall.v1";
/* 다른 페이지 안의 틀(미리보기)에서 열렸는지. 그런 곳에서는 파일 받기·마이크를 쓸 수 없다. */
const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const DAY = 864e5;
const MINUTE = 6e4;

/* 목차: 무엇과 잇나(시책) → 현장에서 어떻게 하나(카드 6장) → 책 3권의 특수교육 내용(8개 영역) → [선택] 어떻게 말하나(뼈대)
   책 영역(book: true)은 서진(1)·서진(2)·박해인 세 권만 근거로 짰다(1.5.0).
   optional 영역은 맨 뒤에 두고, 오늘 카드·회독·바로 재생에 넣지 않는다(설정에서 켜거나 주제를 직접 고르면 볼 수 있다). */
const DECKS = {
  policy: { name: "경북 시책", sub: "무엇과 잇나" },
  six: { name: "시책 학습카드 6장", sub: "현장에서 어떻게 하나" },
  role: { name: "교직관·교사", sub: "어떤 교사인가", book: true },
  incl: { name: "통합교육", sub: "함께 배우게 하는 방법", book: true },
  iep: { name: "개별화교육·학급 운영", sub: "진단에서 IEP, 학급까지", book: true },
  beh: { name: "행동지원·의사소통", sub: "도전행동, AAC, 중도중복", book: true },
  safe: { name: "인권·안전", sub: "지키고 알리는 절차", book: true },
  part: { name: "학부모·지원인력 협력", sub: "상담과 갈등 조정", book: true },
  fut: { name: "미래교육·디지털", sub: "에듀테크와 AI", book: true },
  iss: { name: "교육 이슈", sub: "시민·인성·진로·책임교육", book: true },
  frame: { name: "답변의 뼈대", sub: "어떻게 말하나", optional: true }
};
const DECK_KEYS = Object.keys(DECKS);
const deckLabel = d => DECKS[d].name + (DECKS[d].optional ? " (선택)" : "");

/* 회독: 핵심 키워드만 → 넓히기 → 세부. 회독마다 그 범위의 문제로 말해 본다. */
const COLORS = [["blue", "파랑"], ["green", "초록"], ["coral", "코랄"]];
const ROUNDS = {
  1: { name: "1회독 · 핵심", desc: "비전과 6대 방향, 카드 6장, 책 8개 영역의 정의·핵심어", ask: "시책 카드 문제 6개를 40~60초로" },
  2: { name: "2회독 · 넓히기", desc: "책 8개 영역의 방안·실천과 연결 문장", ask: "즉답형 문항을 3분 안팎으로" },
  3: { name: "3회독 · 실전", desc: "세부 절차·사례와 마무리 문장까지", ask: "구상형과 책 해설이 있는 기출, 실전 세트" }
};

const STATUS = { passed: "익힘", learning: "배우는 중", shaky: "헷갈림", retry: "다시", unseen: "안 봄" };

let CARDS = [], BY = {};      // 키워드 카드(채점·간격 반복)
let UND = [], UBY = {};       // 이해 자동암기(채점 없음)
let QS = [], QBY = {};        // 면접 문항
let QPLAY = {};               // 문항을 자동 재생용 항목으로(문항 → 키워드·답변 뼈대)
let NOTES = {};               // "deck|topic" → 주제 노트
let TOPICS = {};              // deck → 주제 이름(순서대로)
let S = null;                 // 저장되는 상태
let view = "home";
let sess = null;              // 채점 학습 세션

const $ = id => document.getElementById(id);
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const parts = q => q.split(/(\{[^{}]+\})/).filter(Boolean);
const plain = q => q.replace(/[{}]/g, "");
const kwsOf = t => parts(t).filter(p => p[0] === "{").map(p => p.slice(1, -1));
/* {키워드}를 강조 글자로 */
const hl = (t, cls) => parts(t).map(p => p[0] === "{" ? `<b class="${cls || "kw"}">${esc(p.slice(1, -1))}</b>` : esc(p)).join("");
const item = id => BY[id] || UBY[id] || QPLAY[id];
const ymd = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/* ---------- 저장 ---------- */
const DEFAULT_SET = { withOptional: false, newPerDay: 20, maxStage: 3, hideSec: 3, showSec: 3, passes: 1, speedUp: false, shuffle: false, tts: false, undLong: true, theme: "auto", haptic: true };
function load() {
  const s = { c: {}, log: {}, star: {}, att: {}, sets: [], set: Object.assign({}, DEFAULT_SET) };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const o = JSON.parse(raw);
      Object.assign(s, o);
      s.set = Object.assign({}, DEFAULT_SET, o.set || {});
    }
  } catch (e) { /* 저장소를 못 읽으면 새로 시작 */ }
  return s;
}
function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간이 없으면 넘어감 */ } }

/* ---------- 간격 반복 (모른다·안다 두 단계) ----------
   모른다: 10분 뒤 다시. 안다: 간격을 늘림(처음 2일, 이후 간격 × ease). 힌트를 보고 안 것은 짧게(처음 1일, ×1.2).
   간격 7일 이상을 '익힘'으로 센다. */
const isNew = id => !S.c[id];
const learned = id => { const c = S.c[id]; return !!c && c.ivl >= 7; };
function statusOf(id) {
  const c = S.c[id];
  if (!c) return "unseen";
  if (c.miss) return "retry";
  if (c.ivl >= 7) return "passed";
  if (c.lg === 2) return "shaky";
  return "learning";
}
function nextIvl(id, g) {
  const c = S.c[id];
  if (g === 1) return 0;
  if (!c) return g === 2 ? 1 : 2;
  const iv = c.ivl || 0, e = c.ease || 2.5;
  return g === 2 ? Math.max(1, iv * 1.2) : Math.max(2, iv * e);
}
function ivlText(d) { if (d < 1) return "10분"; if (d < 30) return Math.round(d) + "일"; return Math.round(d / 30) + "달"; }
function todayLog() { const k = ymd(); return S.log[k] || (S.log[k] = { n: 0, r: 0, ok: 0, bad: 0, a: 0, iv: 0 }); }
/* g: 1 모른다 · 2 힌트 보고 안다 · 3 안다 */
function grade(id, g) {
  const now = Date.now();
  const wasNew = !S.c[id];
  const c = S.c[id] || { ivl: 0, ease: 2.5, reps: 0, lapses: 0, first: now };
  const iv = nextIvl(id, g);
  if (g === 1) {
    c.lapses = (c.lapses || 0) + (wasNew ? 0 : 1);
    c.ease = Math.max(1.3, (c.ease || 2.5) - 0.2);
    c.ivl = 0; c.due = now + 10 * MINUTE; c.miss = 1;
  } else {
    if (g === 2) c.ease = Math.max(1.3, c.ease - 0.15);
    c.ivl = iv; c.due = dayStart() + Math.round(iv) * DAY + 4 * 36e5;
    delete c.miss;
  }
  c.reps = (c.reps || 0) + 1; c.last = now; c.lg = g;
  S.c[id] = c;
  const l = todayLog();
  if (wasNew) l.n++; else l.r++;
  if (g === 1) l.bad++; else l.ok++;
  save();
}

/* ---------- 학습 범위 ---------- */
/* 선택 영역(답변의 뼈대)을 뺀 기본 범위. 설정에서 켜면 모두 */
const inMain = c => S.set.withOptional || !DECKS[c.deck].optional;
const mainCards = () => CARDS.filter(inMain);
const mainUnd = () => UND.filter(inMain);
/* f: {deck, topic, stage(그 회독만), all(회독 범위 무시), star, ids}. 영역·주제·카드를 직접 고르지 않았으면 선택 영역은 뺀다 */
function scopeIds(f = {}) {
  const max = f.all ? 3 : S.set.maxStage;
  const picked = f.deck || f.topic || f.ids || f.star;
  return CARDS.filter(c => (picked || inMain(c)) &&
    (!f.deck || c.deck === f.deck) && (!f.topic || c.topic === f.topic) &&
    (!f.star || S.star[c.id]) && (!f.ids || f.ids.includes(c.id)) &&
    c.stage <= max && (!f.stage || c.stage === f.stage)
  ).map(c => c.id);
}
function dueIds(scope) {
  const end = dayStart() + DAY;
  return scope.filter(id => S.c[id] && S.c[id].due < end).sort((a, b) => S.c[a].due - S.c[b].due);
}
/* 오늘 떠올릴 카드: 복습할 카드 + 새 카드(회독 순서대로, 하루 새 카드 수까지) */
function planToday(f = {}) {
  const sc = scopeIds(f);
  const due = dueIds(sc);
  const done = (S.log[ymd()] || {}).n || 0;
  const left = Math.max(0, S.set.newPerDay - done);
  const narrow = f.topic || f.star || f.ids;
  const fresh = sc.filter(isNew).sort((a, b) => BY[a].stage - BY[b].stage || BY[a].i - BY[b].i).slice(0, narrow ? sc.length : left);
  return { due, fresh };
}
/* cram = 기록된 일정과 상관없이 그 범위를 모두(틀린 카드 먼저) */
function startSession(f = {}, cram = false) {
  let q;
  if (cram) {
    const ids = scopeIds(f);
    const miss = ids.filter(id => S.c[id] && S.c[id].miss);
    q = miss.concat(ids.filter(id => !miss.includes(id)));
  } else {
    const p = planToday(f);
    const miss = p.due.filter(id => S.c[id].miss);
    q = miss.concat(p.due.filter(id => !S.c[id].miss), p.fresh);
  }
  sess = { q, i: 0, shown: false, ok: 0, bad: 0, f, cram, total: q.length, t0: Date.now(), hint: false, hinted: false };
  go("study");
}

/* ---------- 진도 ---------- */
function prog(ids) {
  const p = { total: ids.length, passed: 0, learning: 0, shaky: 0, retry: 0, unseen: 0 };
  ids.forEach(id => { p[statusOf(id)]++; });
  p.seen = p.total - p.unseen;
  return p;
}
function stackbar(p) {
  const w = k => (p.total ? p[k] / p.total * 100 : 0);
  return `<div class="stackbar" aria-hidden="true">${["passed", "learning", "shaky", "retry"].map(k => `<i class="st-${k}" style="width:${w(k)}%"></i>`).join("")}</div>`;
}
/* 주제 순서는 notes.json에 적힌 순서를 따른다 */
const topicsOf = deck => TOPICS[deck] || [];
const cardsOf = (deck, topic) => CARDS.filter(c => c.deck === deck && (!topic || c.topic === topic));
const undOf = (deck, topic) => UND.filter(c => c.deck === deck && (!topic || c.topic === topic));
function streak() {
  let n = 0, t = dayStart();
  if (!S.log[ymd(t)]) t -= DAY;
  while (S.log[ymd(t)]) { n++; t -= DAY; }
  return n;
}

/* ---------- 화면 이동 ---------- */
const SUBVIEW_TAB = { study: "lib", auto: "lib", map: "lib", notes: "lib" };
function go(v) {
  if (v !== "auto" && typeof apStop === "function") apStop();
  if (v !== "iv" && typeof ivLeave === "function") ivLeave();
  view = v;
  const tab = SUBVIEW_TAB[v] || v;
  document.querySelectorAll("#tabs button").forEach(b => b.setAttribute("aria-current", b.dataset.v === tab ? "page" : "false"));
  render();
  window.scrollTo(0, 0);
}
function render() {
  if (typeof closeSheet === "function") closeSheet(true);
  ({ home, lib, study, auto, map: mindmap, notes, iv: interview, log })[view]();
}
