/* tests/app.test.js — 화면 흐름. jsdom에서 실제 앱 스크립트를 돌려 본다(배치는 tests/layout.mjs가 따로 본다). */
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { boot } = require("./helpers");

test("첫 화면: 오늘 카드, 오늘의 문제, 회독 현황이 보이고 오류가 없다", async () => {
  const a = await boot();
  assert.strictEqual(a.T("#main h1"), "오늘");
  assert.match(a.T(".today"), /오늘 떠올릴 카드 20장/);
  assert.ok(a.d.querySelector(".dq"));
  assert.strictEqual(a.d.querySelectorAll(".rd").length, 3);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("채점 학습: 답 확인 → 안다/모른다, 모른다는 4장 뒤에 다시 나온다", async () => {
  const a = await boot();
  await a.click("#go");
  assert.match(a.T(".meta"), /1 \/ 20/);
  assert.ok(a.d.querySelector("#rv"));
  const first = a.run("sess.q[0]");
  await a.click("#rv");
  assert.strictEqual(a.d.querySelectorAll(".acts.two [data-g]").length, 2);
  await a.click('[data-g="1"]');
  assert.strictEqual(a.run("statusOf('" + first + "')"), "retry");
  assert.strictEqual(a.run("sess.q[4]"), first);
  await a.click("#rv");
  await a.click('.btn.g3');
  assert.strictEqual(a.run("sess.ok"), 1);
  assert.strictEqual(a.run("S.log[ymd()].n"), 2);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("빈칸을 하나씩 눌러 모두 열면 답 확인으로 넘어가고, 힌트를 보면 '안다'가 짧은 간격이 된다", async () => {
  const a = await boot();
  await a.click("#go");
  await a.click("#hintb");
  assert.ok(a.d.querySelector(".blank.hintb"));
  for (const b of [...a.d.querySelectorAll(".blank")]) await a.click(b, 10);
  assert.strictEqual(a.run("sess.shown"), true);
  assert.strictEqual(a.d.querySelector(".btn.g3").dataset.g, "2");
  a.close();
});

test("자동 재생: 가림 → 보임 → 다음 카드로 저절로 넘어가고, 몰라요는 다시 넣는다", async () => {
  const a = await boot();
  a.run("S.set.hideSec=1;S.set.showSec=1");
  await a.click("#goAuto");
  assert.match(a.T(".meta"), /오늘 카드 · 1 \/ 20/);
  assert.strictEqual(a.run("ap.phase"), "hide");
  await a.sleep(1150);
  assert.strictEqual(a.run("ap.phase"), "show");
  await a.sleep(1100);
  assert.strictEqual(a.run("ap.i"), 1);
  const n = a.run("ap.ids.length");
  await a.click("#apMiss");
  assert.strictEqual(a.run("ap.ids.length"), n + 1);
  await a.click("#apPlay");
  assert.strictEqual(a.run("ap.playing"), false);
  await a.click("#apEnd");
  assert.match(a.T(".card.done"), /재생 멈춤/);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("이해 자동암기는 채점 기록을 남기지 않는다", async () => {
  const a = await boot();
  a.run("go('lib')"); await a.sleep(30);
  a.run("S.set.hideSec=1;S.set.showSec=1");
  await a.click("#tUnd");
  assert.match(a.T(".meta"), /이해 자동암기 · 기록 없이/);
  assert.match(a.T(".tagline"), /이해/);
  a.run("apJump(1)"); await a.sleep(20);
  assert.ok(a.d.querySelector(".ansbox"));
  a.run("apJump(1);apJump(1);apJump(1)");
  assert.strictEqual(a.run("Object.keys(S.c).length"), 0);
  assert.strictEqual(a.run("(S.log[ymd()]||{}).a||0"), 0);
  a.close();
});

test("회독 화면: 목차의 주제를 누르면 주제 시트, 거기서 주제 자동 재생", async () => {
  const a = await boot();
  a.run("go('lib')"); await a.sleep(30);
  assert.strictEqual(a.d.querySelectorAll(".axis").length, 4);
  await a.click('.topic[data-t="답변 틀"]');
  assert.match(a.T(".sheet-h"), /답변 틀/);
  await a.click("#tsAuto");
  assert.strictEqual(a.run("view"), "auto");
  assert.strictEqual(a.run("ap.free"), true);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("서브노트: 영역 고르기, 찾기, 키워드 가리기", async () => {
  const a = await boot();
  a.run("go('notes')"); await a.sleep(30);
  assert.ok(a.d.querySelectorAll(".nt").length >= 5);
  await a.click('[data-nd="policy"]');
  assert.match(a.T("#nbody"), /나의 꿈/);
  assert.match(a.T("#nbody"), /만들어 말하지 말 것/);
  await a.click("#nHide");
  assert.ok(a.d.querySelector("#nbody .kw.cover"));
  a.run("NV.q='AAC';notes()"); await a.sleep(30);
  assert.ok(a.d.querySelectorAll(".nt").length >= 3);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("마인드맵: 영역 → 주제 → 카드 노드, 카드 노드를 누르면 카드 시트", async () => {
  const a = await boot();
  a.run("go('map')"); await a.sleep(30);
  assert.ok(a.d.querySelectorAll(".mm-branch").length >= 5);
  assert.ok(a.d.querySelectorAll(".cnode").length > 10);
  await a.click(".cnode");
  assert.ok(a.d.querySelector(".sheet .q"));
  await a.click("#shReveal");
  assert.ok(a.d.querySelector(".sheet .blank.on"));
  await a.click("#mmNone");
  assert.strictEqual(a.d.querySelectorAll(".cnode").length, 0);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("면접 한 문항(즉답형): 첫 문장 시간 → 답변 끝 → 돌아보기 → 자체평가 60점 환산 → 저장", async () => {
  const a = await boot();
  a.run("go('iv')"); await a.sleep(30);
  assert.strictEqual(a.d.querySelectorAll(".qrow").length, 24);
  await a.click('[data-q="e1"]');
  assert.match(a.T(".opener"), /즉답형 ○번 문항에 대하여 말씀드리겠습니다/);
  a.run("$('ivText').value='먼저 공감하고 협력교수를 제안하겠습니다';$('ivText').oninput({target:$('ivText')})");
  await a.click("#ivFirst");
  await a.click("#ivDone");
  assert.strictEqual(a.T("#main h1"), "돌아보기");
  assert.strictEqual(a.d.querySelectorAll(".frame").length >= 3, true);
  assert.strictEqual(a.d.querySelector('[data-kw="e1|협력교수"]').getAttribute("aria-pressed"), "true");
  assert.strictEqual(a.d.querySelector('[data-kw="e1|교육과정 조정"]').getAttribute("aria-pressed"), "false");
  for (let i = 0; i < 6; i++) await a.click(`[data-rb="${i}"][data-v="${i < 3 ? 3 : 2}"]`, 5);
  assert.match(a.T("#rbSum"), /합계 15 \/ 18 → 60점 환산 50점/);
  await a.click("#ivSave");
  assert.strictEqual(a.run("S.att.e1.length"), 1);
  assert.strictEqual(a.run("S.att.e1[0].score"), 15);
  assert.strictEqual(a.T("#main h1"), "면접");
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("면접 한 문항(구상형): 구상실 10분 화면에서 메모하고 답변으로 넘어가면 메모가 보인다", async () => {
  const a = await boot();
  a.run("ivStart(['g3'],'one')"); await a.sleep(30);
  assert.match(a.T(".ivtop"), /구상실 · 10분/);
  a.run("$('ivMemo').value='안전→기능→대체행동';$('ivMemo').oninput({target:$('ivMemo')})");
  await a.click("#ivGo");
  assert.match(a.T(".opener"), /구상형 문항에 대하여 말씀드리겠습니다/);
  assert.match(a.T(".mymemo"), /안전→기능→대체행동/);
  assert.strictEqual(a.d.querySelector("#ivFirst"), null);
  a.close();
});

test("실전 세트: 구상형 1 + 즉답형 3(평가원 2 · 경북 1), 정해진 멘트 순서, 60점 환산과 감점 로그", async () => {
  const a = await boot();
  a.run("go('iv')"); await a.sleep(30);
  await a.click("#setGo");
  const groups = a.run("iv.ids.map(id=>QBY[id].group).join('|')").split("|");
  assert.strictEqual(groups[0], "구상형");
  assert.deepStrictEqual(groups.slice(1, 3), ["즉답·평가원형", "즉답·평가원형"]);
  assert.ok(["즉답·경북형", "시책 카드 문제"].includes(groups[3]));
  await a.click("#ivGo");
  assert.match(a.T(".ivtop"), /평가실 · 1 \/ 4/);
  for (let i = 1; i <= 3; i++) {
    await a.click("#ivDone");
    assert.match(a.T(".opener"), new RegExp("즉답형 " + i + "번 문항에 대하여"));
  }
  await a.click("#ivDone");
  assert.strictEqual(a.T("#main h1"), "실전 세트 돌아보기");
  assert.match(a.T("#main"), /4\/4문항 완주/);
  assert.strictEqual(a.d.querySelectorAll("[data-log]").length, 3);
  for (let i = 0; i < 6; i++) await a.click(`[data-rb="${i}"][data-v="3"]`, 5);
  assert.match(a.T("#rbSum"), /60점 환산 60점/);
  await a.click("#ivSave");
  assert.strictEqual(a.run("S.sets.length"), 1);
  assert.strictEqual(a.run("S.sets[0].done"), 4);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("실전 세트: 15분이 지나면 종료음과 함께 끊기고 완주하지 못한 문항이 표시된다", async () => {
  const a = await boot();
  a.run("ivStart(pickSet(),'set')"); await a.sleep(30);
  await a.click("#ivGo");
  await a.click("#ivDone");
  a.run("iv.room0=Date.now()-901000");
  await a.sleep(400);
  assert.strictEqual(a.T("#main h1"), "실전 세트 돌아보기");
  assert.match(a.T("#main"), /종료음이 울려 끝났어요/);
  assert.match(a.T("#main"), /1\/4문항 완주/);
  a.close();
});

test("찾기와 기록 화면, 저장된 기록 이어 가기", async () => {
  const a = await boot({ storage: { c: { f04: { ivl: 8, ease: 2.5, reps: 3, due: Date.now() + 5 * 864e5, lg: 3 }, zzz: { ivl: 1 } }, log: {}, star: { p01: 1 }, att: {}, sets: [], set: { newPerDay: 10 } } });
  assert.match(a.T(".today"), /10장/);
  assert.strictEqual(a.run("statusOf('f04')"), "passed");
  assert.strictEqual(a.run("'zzz' in S.c"), false);
  await a.click("#gsearch");
  a.run("$('gq').value='꿈담채';$('gq').oninput()"); await a.sleep(20);
  assert.match(a.T("#gres"), /키워드 카드/);
  assert.match(a.T("#gres"), /면접 문항/);
  a.run("closeSheet(true);go('log')"); await a.sleep(30);
  assert.match(a.T(".stats"), /1\/120/);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});
