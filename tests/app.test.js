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
  const axes = [...a.d.querySelectorAll(".axis")];
  assert.strictEqual(axes.length, 4);
  assert.match(axes[0].textContent, /경북 시책/);
  assert.ok(axes[3].matches("details.opt") && /선택 · 답변의 뼈대/.test(axes[3].textContent));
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
  assert.strictEqual(a.d.querySelectorAll(".qrow").length, 59);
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
  const a = await boot({ storage: { c: { p01: { ivl: 8, ease: 2.5, reps: 3, due: Date.now() + 5 * 864e5, lg: 3 }, zzz: { ivl: 1 } }, log: {}, star: { p01: 1 }, att: {}, sets: [], set: { newPerDay: 10 } } });
  assert.match(a.T(".today"), /10장/);
  assert.strictEqual(a.run("statusOf('p01')"), "passed");
  assert.strictEqual(a.run("'zzz' in S.c"), false);
  await a.click("#gsearch");
  a.run("$('gq').value='꿈담채';$('gq').oninput()"); await a.sleep(20);
  assert.match(a.T("#gres"), /키워드 카드/);
  assert.match(a.T("#gres"), /면접 문항/);
  a.run("closeSheet(true);go('log')"); await a.sleep(30);
  assert.match(a.T(".stats"), /1\/262/);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("답변의 뼈대는 선택 영역: 맨 뒤에 있고 오늘 카드·회독·바로 재생에 나오지 않으며, 켜면 함께 나온다", async () => {
  const a = await boot();
  assert.strictEqual(a.run("DECK_KEYS.join(',')"), "policy,six,terms,frame");
  assert.strictEqual(a.run("mainCards().length"), 262);
  await a.click("#go");
  assert.strictEqual(a.run("sess.q.some(id=>BY[id].deck==='frame')"), false);
  assert.strictEqual(a.run("BY[sess.q[0]].deck"), "policy");
  assert.strictEqual(a.run("scopeIds({stage:1,all:true}).length"), 56);
  assert.strictEqual(a.run("scopeIds({deck:'frame',all:true}).length"), 40);
  assert.strictEqual(a.run("apSets().find(x=>x[0]==='all')[2].length"), 262);
  a.run("go('lib')"); await a.sleep(30);
  await a.click("#optOn");
  assert.strictEqual(a.run("mainCards().length"), 302);
  assert.strictEqual(a.run("scopeIds({stage:1,all:true}).length"), 68);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("인풋과 아웃풋이 같은 내용으로 이어진다: 문항 답안 틀 읽기·자동 재생, 주제에서 관련 문항으로", async () => {
  const a = await boot();
  a.run("go('iv')"); await a.sleep(30);
  await a.click("#ivRead");
  assert.strictEqual(a.run("view"), "notes");
  assert.strictEqual(a.d.querySelectorAll(".nqs").length, 59);
  assert.match(a.T("#nbody"), /답변 골격 · 예상질문 페이지/);
  assert.match(a.T("#nbody"), /답변 뼈대 · 대기실 요약집/);
  await a.click("[data-qplay]");
  assert.strictEqual(a.run("ap.free && item(ap.ids[0]).qitem"), true);
  a.run("apJump(1)"); await a.sleep(20);
  assert.ok(a.d.querySelector(".ansbox .kw"));
  a.run("apStop();go('lib')"); await a.sleep(30);
  await a.click('.topic[data-t="④ 통합교육"]');
  assert.match(a.T("#tsQs"), /관련 문항 \d+개로 말해 보기/);
  await a.click("#tsQs");
  assert.strictEqual(a.run("view"), "iv");
  assert.ok(a.d.querySelectorAll(".qrow").length >= 2 && a.d.querySelectorAll(".qrow").length < 59);
  assert.ok(a.d.querySelector('[data-q="c4"]'));
  a.run("go('home')"); await a.sleep(30);
  await a.click('.rd[data-round="1"]');
  assert.match(a.T("#sheetw .sheet"), /넣기 · 인풋[\s\S]*꺼내기 · 아웃풋/);
  await a.click('[data-rnote="1"]');
  assert.match(a.T("#nStageX"), /1회독 범위만/);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});

test("모든 키워드 카드 주제에 인풋(이해나 노트)과 아웃풋(문항)이 있다", async () => {
  const a = await boot();
  const lonely = a.run("DECK_KEYS.filter(d=>!DECKS[d].optional).flatMap(d=>topicsOf(d).filter(t=>cardsOf(d,t).length&&!relatedQs(d,t).length).map(t=>d+'|'+t)).join(',')");
  assert.strictEqual(lonely, "");
  a.close();
});

test("출처 표시: 책에서 정리한 카드는 '책 정리', 생활법령·교육청 자료로 확인한 카드는 '공식 자료', 자료 모음에서 온 카드는 '자료 모음'으로 나온다", async () => {
  const a = await boot();
  assert.strictEqual(a.run("srcLabel('서진(1) 안전교육')"), "책 정리 서진(1) 안전교육");
  assert.strictEqual(a.run("srcLabel('박해인 학부모 상담')"), "책 정리 박해인 학부모 상담");
  assert.strictEqual(a.run("srcLabel('4-7 키워드 뱅크')"), "자료 모음 4-7 키워드 뱅크");
  assert.strictEqual(a.run("srcLabel('생활법령 특수교육법 제22조')"), "공식 자료 생활법령 특수교육법 제22조");
  assert.strictEqual(a.run("srcLabel('경기도교육청 학교폭력 사안처리 가이드북(2022판)')"), "공식 자료 경기도교육청 학교폭력 사안처리 가이드북(2022판)");
  assert.strictEqual(a.run("srcLabel('국립특수교육원 특수교육 연차보고서 2022~2026')"), "공식 자료 국립특수교육원 특수교육 연차보고서 2022~2026");
  assert.strictEqual(a.run("srcLabel('교육부 제6차 특수교육발전 5개년 계획(2023~2027) 14쪽')"), "공식 자료 교육부 제6차 특수교육발전 5개년 계획(2023~2027) 14쪽");
  assert.strictEqual(a.run("srcLabel('서진(1) 디지털 기반 교육 · 교육부 제6차 특수교육발전 5개년 계획')"), "책 정리 서진(1) 디지털 기반 교육 · 교육부 제6차 특수교육발전 5개년 계획");
  // 실제 카드 시트에서도: 책 카드(t78)와 자료 모음 카드(첫 정책 카드)
  a.run("cardSheet('t78')"); await a.sleep(30);
  assert.match(a.T(".sheet .src"), /^책 정리 서진/);
  a.run("closeSheet && closeSheet()"); await a.sleep(30);
  a.run("cardSheet('t157')"); await a.sleep(30);
  assert.match(a.T(".sheet .src"), /^공식 자료 생활법령/);
  a.run("closeSheet && closeSheet()"); await a.sleep(30);
  a.run("cardSheet('p01')"); await a.sleep(30);
  assert.match(a.T(".sheet .src"), /^자료 모음 /);
  assert.deepStrictEqual(a.errors, []);
  a.close();
});
