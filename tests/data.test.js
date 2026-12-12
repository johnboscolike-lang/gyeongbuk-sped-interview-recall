/* tests/data.test.js — 콘텐츠 규칙. 카드·이해·문항·노트가 서로 어긋나지 않는지, 자료의 구분(해석·예시·자체 제작)이 지켜지는지 본다. */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const D = n => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "app", "data", n + ".json"), "utf8"));
const cards = D("cards"), und = D("understand"), qs = D("questions"), notes = D("notes");
const DECKS = ["policy", "six", "role", "incl", "iep", "beh", "safe", "part", "fut", "iss", "frame"];
const BOOK_DECKS = ["role", "incl", "iep", "beh", "safe", "part", "fut", "iss"];
const FLAGS = ["", "해석", "예시", "2026 기준", "연습용 제안", "보도", "기출 재구성"];
const topicKeys = new Set(notes.map(n => n.deck + "|" + n.topic));
const blanks = q => (q.match(/\{[^{}]+\}/g) || []);

test("id가 겹치지 않는다", () => {
  const ids = [...cards, ...und, ...qs].map(x => x.id);
  assert.strictEqual(new Set(ids).size, ids.length);
});

test("키워드 카드: 영역·주제·회독·빈칸 규칙", () => {
  for (const c of cards) {
    assert.ok(DECKS.includes(c.deck), c.id + " 영역");
    assert.ok(topicKeys.has(c.deck + "|" + c.topic), c.id + " 주제 노트 없음: " + c.topic);
    assert.ok([1, 2, 3].includes(c.stage), c.id + " 회독");
    const b = blanks(c.q);
    assert.ok(b.length >= 1 && b.length <= 6, c.id + " 빈칸 수 " + b.length);
    assert.ok(!/[{}]/.test(c.q.replace(/\{[^{}]+\}/g, "")), c.id + " 괄호 짝");
    assert.ok(FLAGS.includes(c.flag), c.id + " 꼬리표 " + c.flag);
    assert.ok(c.src, c.id + " 출처");
  }
});

test("이해 항목: 답에 강조가 있고 주제 노트가 있다", () => {
  for (const u of und) {
    assert.ok(DECKS.includes(u.deck), u.id);
    assert.ok(topicKeys.has(u.deck + "|" + u.topic), u.id + " 주제 노트 없음: " + u.topic);
    assert.ok(blanks(u.a).length >= 1, u.id + " 강조 없음");
    assert.ok(FLAGS.includes(u.flag), u.id + " 꼬리표 " + u.flag);
    assert.ok(/[?？]$/.test(u.q.trim()) || /\)$/.test(u.q.trim()), u.id + " 질문 꼴");
  }
});

test("모든 주제에 카드나 이해 항목이 있고, 1회독 카드만으로도 영역마다 뼈대가 선다", () => {
  for (const n of notes) {
    const has = cards.some(c => c.deck === n.deck && c.topic === n.topic) || und.some(u => u.deck === n.deck && u.topic === n.topic);
    assert.ok(has, n.topic + " 비어 있음");
    assert.ok(n.summary, n.topic + " 요약");
  }
  for (const d of DECKS) assert.ok(cards.some(c => c.deck === d && c.stage === 1) || false, d + " 1회독 카드");
});

test("해석·기준 구분: 특수교육 연결 카드는 '해석', 2026 사업 카드는 '2026 기준' 표시가 있다", () => {
  for (const c of cards) {
    if (c.topic === "6대 방향 ↔ 특수교육" || c.topic === "그 밖의 시책 ↔ 특수교육") assert.strictEqual(c.flag, "해석", c.id);
    if (c.topic === "특수교육 방향과 사업") assert.strictEqual(c.flag, "2026 기준", c.id);
  }
  const vision = notes.find(n => n.topic === "비전과 여섯 갈래 길");
  assert.match(vision.caution, /만들어 말하지 말 것/);
});

test("문항: 경북 자료 모음 24개를 그대로 두고, 책 해설이 있는 기출을 따로 묶는다. 연결된 카드가 모두 있다", () => {
  const by = g => qs.filter(q => q.group === g).length;
  assert.deepStrictEqual(["구상형", "즉답·평가원형", "즉답·경북형", "시책 카드 문제"].map(g => qs.filter(q => q.group === g && /^3-\d /.test(q.src)).length), [6, 6, 6, 6]);
  assert.ok(by("기출·책 해설") >= 100, "기출 " + by("기출·책 해설"));
  const cid = new Set(cards.map(c => c.id)), uid = new Set(und.map(u => u.id));
  for (const q of qs) {
    assert.ok(q.prompt && q.title && q.label, q.id);
    assert.ok(q.kw.length >= 2, q.id + " 키워드");
    assert.ok(q.frames.length || q.model, q.id + " 답안 틀이나 답변 예시");
    assert.ok(q.cards.length >= 3, q.id + " 연결 카드");
    q.cards.forEach(c => assert.ok(cid.has(c), q.id + " 없는 카드 " + c));
    q.und.forEach(u => assert.ok(uid.has(u), q.id + " 없는 이해 " + u));
    assert.ok([1, 2, 3].includes(q.stage) && q.sec > 0, q.id);
    if (q.group === "기출·책 해설") {
      assert.ok(["구상형", "즉답형"].includes(q.type), q.id);
      assert.match(q.src, /^(서진|박해인)/, q.id + " 책 출처");
      assert.match(q.frames[0].from, /책 해설/, q.id);
    } else assert.strictEqual(q.type, q.group === "구상형" ? "구상형" : "즉답형", q.id);
  }
});

test("책 영역은 책 3권만 근거로 한다(출처가 책 이름으로 시작)", () => {
  for (const x of [...cards, ...und].filter(x => BOOK_DECKS.includes(x.deck))) assert.match(x.src, /^(서진\(1\)|서진\(2\)|박해인)/, x.id + " " + x.src);
  for (const x of [...cards, ...und]) assert.ok(!/생활법령|법제처|연차보고서/.test(x.src), x.id + " 책이 아닌 출처");
});

test("일정·개인 정보가 데이터에 들어 있지 않다", () => {
  const all = JSON.stringify([cards, und, qs, notes]);
  for (const w of ["성암초", "펜타힐즈", "수험표", "결혼식", "방학식", "12/1", "1/6", "입실"]) assert.ok(!all.includes(w), "들어 있음: " + w);
});

test("판 번호: index.html의 ?v= 값이 모두 같고 main.js의 APP_VER와 같다", () => {
  const APP = path.join(__dirname, "..", "app");
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  const vs = [...html.matchAll(/(?:css|js)\/[\w.-]+\?v=([\w.]+)/g)].map(m => m[1]);
  assert.equal(vs.length, 11);
  const ver = fs.readFileSync(path.join(APP, "js", "main.js"), "utf8").match(/const APP_VER = "([\w.]+)"/)[1];
  assert.deepEqual([...new Set(vs)], [ver]);
});
