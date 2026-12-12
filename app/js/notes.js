/* notes.js — 서브노트(인풋): 진도와 상관없이 주제를 골라 읽는다. 자료 모음의 요약을 그대로 담는다.
   키워드는 빨간 글자, '키워드 가리기'를 켜면 눌러서 확인. '예상 문항'에서는 문항별 답안 틀을 읽는다. */
"use strict";

const NV = { deck: "policy", q: "", hide: false, jump: "", stage: 0 };
const NOTE_QS = "qs";   // 서브노트의 '예상 문항' 묶음

const kwHide = (t, hide) => parts(t).map(p => p[0] === "{" ? `<b class="kw${hide ? " cover" : ""}">${esc(p.slice(1, -1))}</b>` : esc(p)).join("");

function noteTopicHTML(deck, topic, q, stage) {
  const has = t => !q || String(t).toLowerCase().includes(q);
  const st = c => !stage || c.stage === stage;
  const n = NOTES[deck + "|" + topic] || {};
  const cs = cardsOf(deck, topic).filter(c => st(c) && (has(plain(c.q)) || has(c.note) || has(topic)));
  const us = undOf(deck, topic).filter(u => st(u) && (has(u.q) || has(plain(u.a)) || has(topic)));
  if ((q || stage) && !cs.length && !us.length) return "";
  return `<section class="nt" id="nt-${deck}-${topicsOf(deck).indexOf(topic)}" data-deck="${deck}">
    <div class="nth"><h2>${esc(topic)}</h2><button class="chip" data-play="${esc(topic)}">▶ 자동 재생</button></div>
    ${n.summary ? `<p class="sum">${esc(n.summary)}</p>` : ""}
    ${n.caution ? `<p class="caution">${esc(n.caution)}</p>` : ""}
    ${cs.length ? `<ul class="nlist">${cs.map(c => `<li>
        <p class="nq">${cardLine(c, NV.hide)}${flagTag(c.flag)}</p>
        ${c.note ? `<p class="nn">${esc(c.note)}</p>` : ""}
      </li>`).join("")}</ul>` : ""}
    ${us.length ? `<p class="nlab">이해 · 설명할 수 있으면 돼요</p><dl class="ulist">${us.map(u => `<dt>${esc(u.q)}${flagTag(u.flag)}</dt><dd>${kwHide(u.a, NV.hide)}</dd>`).join("")}</dl>` : ""}
    ${!q && !stage && n.read && n.read.length ? `<details class="read"><summary>읽을거리 · 외우지 않아도 돼요</summary><ul>${n.read.map(r => `<li>${esc(r)}</li>`).join("")}</ul></details>` : ""}
  </section>`;
}

/* 예상 문항: 문항, 키워드, 자료의 답안 틀 두 가지, 특수학급 예시를 그대로 읽는다 */
function noteQuestionsHTML(q) {
  const has = t => !q || String(t).toLowerCase().includes(q);
  return IV_GROUPS.map(g => {
    const list = QS.filter(x => x.group === g && (has(x.prompt) || has(x.title) || x.kw.some(has)));
    if (!list.length) return "";
    return `<section class="nt" data-deck="${NOTE_QS}">
      <div class="nth"><h2>${esc(g)}</h2><button class="chip" data-qplay="${esc(g)}">▶ 자동 재생</button></div>
      <p class="caution">${g === IV_EXAM ? "책에 실린 기출(응시자 후기로 복기)과 책 해설의 키워드 분석이에요. 채점 기준은 아니에요." : "자체 제작 예상 문항과 답안 틀이에요. 실제 기출이나 채점 기준이 아니에요."}</p>
      ${list.map(x => `<article class="nqs">
        <p class="nqh"><b>${esc(x.label)}</b><button class="lnk" data-say="${x.id}">말해 보기 ›</button></p>
        <p class="prompt sm">${esc(x.prompt)}</p>
        <p class="nq">${x.kw.map(k => `<b class="kw${NV.hide ? " cover" : ""}">${esc(k)}</b>`).join(" · ")}</p>
        ${x.frames.map(f => `<p class="frh">${esc(f.from)}</p><ul class="fr">${f.lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>`).join("")}
        ${x.model ? `<p class="frh">답변 예시 · 40~60초 연습용</p><p class="model">${esc(x.model)}</p>` : ""}
        ${x.example ? `<p class="frh">특수학급 예시</p><p class="model">${esc(x.example)}</p>` : ""}
      </article>`).join("")}
    </section>`;
  }).join("");
}

function notes() {
  const q = NV.q.trim().toLowerCase();
  const stage = q ? 0 : NV.stage;
  let body;
  if (q) body = DECK_KEYS.map(d => topicsOf(d).map(t => noteTopicHTML(d, t, q, 0)).join("")).join("") + noteQuestionsHTML(q);
  else if (stage) body = DECK_KEYS.filter(d => inMain({ deck: d })).map(d => topicsOf(d).map(t => noteTopicHTML(d, t, "", stage)).join("")).join("");
  else if (NV.deck === NOTE_QS) body = noteQuestionsHTML("");
  else body = topicsOf(NV.deck).map(t => noteTopicHTML(NV.deck, t, "", 0)).join("");
  const plainDeck = !q && !stage;
  $("main").innerHTML = `<h1>서브노트</h1>
    <p class="muted">자료 모음과 책 내용을 주제별로 요약했어요. 빨간 글자가 답변에서 꺼낼 키워드예요. 가이드북·매뉴얼은 해마다, 시도마다 달라질 수 있으니 시험 전에 최신판을 확인하세요.</p>
    <input type="search" id="nq" value="${esc(NV.q)}" placeholder="노트에서 찾기: AAC, 회복적 대화…" aria-label="서브노트에서 찾기" enterkeyhint="search" autocomplete="off">
    <div class="chips">${DECK_KEYS.map(d => `<button class="chip" data-nd="${d}" aria-pressed="${plainDeck && d === NV.deck}">${esc(deckLabel(d))}</button>`).join("")}
      <button class="chip" data-nd="${NOTE_QS}" aria-pressed="${plainDeck && NV.deck === NOTE_QS}">예상 문항</button>
      ${stage ? `<button class="chip" id="nStageX" aria-pressed="true">${stage}회독 범위만 ✕</button>` : ""}</div>
    <div class="chips"><button class="chip" id="nHide" aria-pressed="${NV.hide}">키워드 가리기</button>${plainDeck && NV.deck !== NOTE_QS ? `<button class="chip" id="nMap">마인드맵으로 보기</button>` : ""}</div>
    ${plainDeck && NV.deck !== NOTE_QS ? `<p class="toc">${topicsOf(NV.deck).map((t, i) => `<a href="#nt-${NV.deck}-${i}" data-toc="${i}">${esc(t)}</a>`).join("")}</p>` : ""}
    <div id="nbody">${body || `<p class="muted">찾은 것이 없어요.</p>`}</div>`;
  $("nq").oninput = e => {
    NV.q = e.target.value;
    const pos = e.target.selectionStart;
    notes();
    const i = $("nq"); i.focus(); try { i.setSelectionRange(pos, pos); } catch (err) { /* 일부 브라우저는 search 입력에서 막음 */ }
  };
  document.querySelectorAll("[data-nd]").forEach(b => { b.onclick = () => { NV.deck = b.dataset.nd; NV.q = ""; NV.stage = 0; notes(); }; });
  if ($("nStageX")) $("nStageX").onclick = () => { NV.stage = 0; notes(); };
  $("nHide").onclick = () => { NV.hide = !NV.hide; notes(); };
  if ($("nMap")) $("nMap").onclick = () => { MM.deck = NV.deck; go("map"); };
  document.querySelectorAll("[data-toc]").forEach(a => { a.onclick = e => {
    e.preventDefault();
    const el = $("nt-" + NV.deck + "-" + a.dataset.toc);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }; });
  document.querySelectorAll("[data-play]").forEach(b => { b.onclick = () => {
    const d = b.closest(".nt").dataset.deck;
    startAuto(topicPlayIds(d, b.dataset.play), b.dataset.play, { free: true });
  }; });
  document.querySelectorAll("[data-qplay]").forEach(b => { b.onclick = () => startAuto(QS.filter(x => x.group === b.dataset.qplay).map(x => x.id), b.dataset.qplay + " 답안 틀", { free: true }); });
  document.querySelectorAll("[data-say]").forEach(b => { b.onclick = () => ivStart([b.dataset.say], "one"); });
  /* 가린 키워드는 누르면 보인다 */
  document.querySelectorAll("#nbody .cover").forEach(k => { k.onclick = () => k.classList.remove("cover"); });
  if (NV.jump) {
    const el = $("nt-" + NV.deck + "-" + topicsOf(NV.deck).indexOf(NV.jump));
    NV.jump = "";
    if (el) setTimeout(() => el.scrollIntoView({ block: "start" }), 30);
  }
}
