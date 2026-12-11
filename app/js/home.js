/* home.js — '오늘'(지금 할 일 하나 + 오늘의 문제 + 회독 현황)과 '회독'(도구·회독 순서·목차). */
"use strict";

/* 오늘의 문제: 날짜마다 하나씩 돌아가며 보여 준다 */
function dailyQuestion() {
  if (!QS.length) return null;
  const n = Math.floor(dayStart() / DAY);
  return QS[n % QS.length];
}
function lastScore(qid) {
  const a = (S.att[qid] || []).slice(-1)[0];
  return a ? a : null;
}

function roundInfo(r) {
  const p = prog(mainCards().filter(c => c.stage === r).map(c => c.id));
  const qs = QS.filter(q => q.stage === r);
  return { p, qs, tried: qs.filter(q => (S.att[q.id] || []).length).length };
}
/* 회독 줄: 이름·범위·진도만 보여 주고, 누르면 '넣기'와 '꺼내기'를 고르는 시트가 뜬다 */
function roundsHTML() {
  return `<div class="rounds">${[1, 2, 3].map(r => {
    const { p, qs, tried } = roundInfo(r);
    const [no, nm] = ROUNDS[r].name.split(" · ");
    return `<button class="rd" data-round="${r}">
      <span class="rdn" aria-hidden="true">${r}</span>
      <span class="rdt"><b>${nm}<span class="muted small"> ${no}</span></b><small class="muted">${ROUNDS[r].desc}</small>${stackbar(p)}</span>
      <span class="rdc muted small"><span>익힘 ${p.passed}/${p.total}</span><span>문항 ${tried}/${qs.length}</span></span>
    </button>`;
  }).join("")}</div>`;
}
function roundSheet(r) {
  const { p, qs, tried } = roundInfo(r);
  sheet(`<p class="crumbs">회독 순서</p>
    <h2 class="sheet-h">${ROUNDS[r].name}</h2>
    <p class="muted small">${ROUNDS[r].desc}</p>
    ${stackbar(p)}
    <p class="reslab">① 넣기 · 인풋</p>
    <div class="pair">
      <button class="btn" data-rauto="${r}">▶ 자동 재생<small>가렸다 보여 주기</small></button>
      <button class="btn" data-rnote="${r}">서브노트 읽기<small>이 범위만</small></button>
    </div>
    <p class="reslab">② 꺼내기 · 아웃풋</p>
    <div class="pair">
      <button class="btn primary" data-rstudy="${r}">빈칸 떠올리기<small>키워드 ${p.total}장 · 익힘 ${p.passed}</small></button>
      <button class="btn" data-rask="${r}">문항 말하기<small>${tried}/${qs.length}문항 답함</small></button>
    </div>
    <p class="muted small">말해 보기: ${ROUNDS[r].ask}</p>`);
  bindRoundActs();
}
function bindRoundActs() {
  document.querySelectorAll("[data-rauto]").forEach(b => { b.onclick = () => {
    const r = +b.dataset.rauto;
    closeSheet(true);
    startAuto(mainCards().filter(c => c.stage === r).map(c => c.id), ROUNDS[r].name);
  }; });
  document.querySelectorAll("[data-rstudy]").forEach(b => { b.onclick = () => { closeSheet(true); startSession({ stage: +b.dataset.rstudy, all: true }, true); }; });
  document.querySelectorAll("[data-rnote]").forEach(b => { b.onclick = () => { closeSheet(true); NV.deck = "policy"; NV.q = ""; NV.stage = +b.dataset.rnote; go("notes"); }; });
  document.querySelectorAll("[data-rask]").forEach(b => { b.onclick = () => { closeSheet(true); IVF.group = "r" + b.dataset.rask; IVF.card = ""; IVF.topic = ""; iv = null; go("iv"); }; });
}
function bindRounds() {
  document.querySelectorAll("[data-round]").forEach(b => { b.onclick = () => roundSheet(+b.dataset.round); });
}

function home() {
  const p = planToday();
  const n = p.due.length + p.fresh.length;
  const l = S.log[ymd()] || { n: 0, r: 0 };
  const dq = dailyQuestion();
  const mins = Math.max(1, Math.round((p.due.length * 12 + p.fresh.length * 25) / 60));
  $("main").innerHTML = `<h1>오늘</h1>
    <p class="muted">${l.n + l.r ? `오늘 ${l.n + l.r}장 떠올렸어요 · 연속 ${streak()}일` : "핵심 키워드부터 떠올리고, 문제로 말해 보는 하루예요."}</p>
    <section class="today">
      <small>${n ? "오늘 떠올릴 카드" : "오늘 카드는 끝났어요"}</small>
      <b class="big">${n}장</b>
      <p class="row muted"><span>복습 ${p.due.length}</span><span>새 카드 ${p.fresh.length}</span>${n ? `<span>약 ${mins}분</span>` : ""}</p>
      <div class="herob">
        <button class="btn primary" id="go">${n ? "떠올리기 시작" : "새 카드 10장 더"}</button>
        <button class="btn line" id="goAuto">▶ 먼저 자동 재생으로 보기</button>
      </div>
    </section>
    ${dq ? `<section class="dq">
      <div class="dqt"><small>오늘의 문제 · ${esc(dq.label)} · ${dq.type}</small><p>${esc(dq.prompt)}</p></div>
      <button class="btn" id="dqGo">답하기</button>
    </section>` : ""}
    <h2>회독 현황 <span class="muted small">누르면 넣기·꺼내기를 골라요</span></h2>
    ${roundsHTML()}`;
  $("go").onclick = () => {
    if (!n) { S.set.newPerDay = ((S.log[ymd()] || {}).n || 0) + 10; save(); }
    startSession();
  };
  $("goAuto").onclick = () => {
    const ids = p.due.concat(p.fresh);
    if (ids.length) startAuto(ids, "오늘 카드"); else { ap = null; go("auto"); }
  };
  if ($("dqGo")) $("dqGo").onclick = () => ivStart([dq.id], "one");
  bindRounds();
}

function lib() {
  const all = prog(mainCards().map(c => c.id));
  $("main").innerHTML = `<h1>회독</h1>
    <p class="muted">키워드 카드는 말로 꺼낼 단어만 채점하고, 이해는 채점 없이 자동암기로 흘려 봐요. 회독마다 그 범위 문제로 말해 봐요.</p>
    <div class="tools4">
      <button class="tool hot" id="tAuto"><b>▶ 자동 재생</b><small>깜빡이처럼 가렸다 보여 주기</small></button>
      <button class="tool hot" id="tUnd"><b>▶ 이해 자동암기</b><small>채점 없이 듣고 보기 · ${mainUnd().length}개</small></button>
      <button class="tool" id="tMap"><b>마인드맵</b><small>영역 → 주제 → 키워드</small></button>
      <button class="tool" id="tNote"><b>서브노트</b><small>주제 골라 읽기 · 진도 무관</small></button>
    </div>
    <h2>회독 순서</h2>
    ${roundsHTML()}
    <h2>목차 <span class="muted small">키워드 ${all.total}장 · 익힘 ${all.passed}</span></h2>
    ${DECK_KEYS.map(d => {
      const pd = prog(cardsOf(d).map(c => c.id));
      const opt = DECKS[d].optional;
      return `<${opt ? "details" : "section"} class="axis${opt ? " opt" : ""}">
        ${opt ? `<summary><b>선택 · ${esc(DECKS[d].name)}</b><small class="muted">${esc(DECKS[d].sub)} · ${pd.total}장 · 익힘 ${pd.passed}</small></summary>
        <p class="muted small">면접 형식, 답변 틀, 막혔을 때 쓰는 문구예요. ${S.set.withOptional ? "지금은 오늘 카드와 회독에 함께 나와요." : "오늘 카드와 회독에는 넣지 않았어요. 필요할 때 주제를 골라 보세요."}</p>
        <div class="chips"><button class="chip" id="optOn" aria-pressed="${!!S.set.withOptional}">오늘 카드·회독에도 넣기</button></div>`
        : `<div class="axh"><b>${esc(DECKS[d].name)}</b><small class="muted">${esc(DECKS[d].sub)} · ${pd.total}장 · 익힘 ${pd.passed}</small></div>`}
        <div class="topics">${topicsOf(d).map(t => {
          const cs = cardsOf(d, t), us = undOf(d, t), pt = prog(cs.map(c => c.id));
          const due = dueIds(cs.map(c => c.id)).length;
          return `<button class="topic" data-d="${d}" data-t="${esc(t)}">
            <span class="tn">${esc(t)}</span>
            <span class="tc muted small">${due ? `<em>복습 ${due}</em> · ` : ""}${cs.length ? `키워드 ${cs.length}` : ""}${cs.length && us.length ? " · " : ""}${us.length ? `이해 ${us.length}` : ""}</span>
            ${cs.length ? stackbar(pt) : ""}
          </button>`;
        }).join("")}</div>
      </${opt ? "details" : "section"}>`;
    }).join("")}
    <details class="scope">
      <summary>오늘 카드에 넣을 범위 <span class="muted small">${S.set.maxStage === 3 ? "1~3회독" : S.set.maxStage === 2 ? "1~2회독" : "1회독만"}</span></summary>
      <div class="chips">${[[1, "1회독만"], [2, "1~2회독"], [3, "1~3회독"]].map(([v, t]) => `<button class="chip" data-max="${v}" aria-pressed="${S.set.maxStage === v}">${t} ${mainCards().filter(c => c.stage <= v).length}장</button>`).join("")}</div>
      <p class="muted small">‘오늘’의 카드가 이 범위에서만 나와요. 주제나 회독을 직접 고르면 범위와 상관없이 볼 수 있어요.</p>
    </details>`;
  $("tAuto").onclick = () => { ap = null; go("auto"); };
  $("tUnd").onclick = () => startAuto(mainUnd().map(c => c.id), "이해 자동암기", { free: true });
  $("tMap").onclick = () => go("map");
  $("tNote").onclick = () => go("notes");
  document.querySelectorAll(".topic").forEach(b => { b.onclick = () => topicSheet(b.dataset.d, b.dataset.t); });
  document.querySelectorAll("[data-max]").forEach(b => { b.onclick = () => {
    S.set.maxStage = +b.dataset.max; save(); lib();
    document.querySelector("details.scope").open = true;
  }; });
  if ($("optOn")) $("optOn").onclick = () => {
    S.set.withOptional = !S.set.withOptional; save(); lib();
    document.querySelector("details.axis.opt").open = true;
  };
  bindRounds();
}
