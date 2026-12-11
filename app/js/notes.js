/* notes.js — 서브노트: 진도와 상관없이 주제를 골라 읽는다. 키워드는 빨간 글자, '키워드 가리기'를 켜면 눌러서 확인. */
"use strict";

const NV = { deck: "frame", q: "", hide: false, jump: "" };

function noteTopicHTML(deck, topic, q) {
  const has = t => !q || String(t).toLowerCase().includes(q);
  const n = NOTES[deck + "|" + topic] || {};
  const cs = cardsOf(deck, topic).filter(c => has(plain(c.q)) || has(c.note) || has(topic));
  const us = undOf(deck, topic).filter(u => has(u.q) || has(plain(u.a)) || has(topic));
  if (q && !cs.length && !us.length) return "";
  return `<section class="nt" id="nt-${deck}-${topicsOf(deck).indexOf(topic)}">
    <div class="nth"><h2>${esc(topic)}</h2><button class="chip" data-play="${esc(topic)}">▶ 자동 재생</button></div>
    ${n.summary ? `<p class="sum">${esc(n.summary)}</p>` : ""}
    ${n.caution ? `<p class="caution">${esc(n.caution)}</p>` : ""}
    ${cs.length ? `<ul class="nlist">${cs.map(c => `<li>
        <p class="nq">${cardLine(c, NV.hide)}${flagTag(c.flag)}</p>
        ${c.note ? `<p class="nn">${esc(c.note)}</p>` : ""}
      </li>`).join("")}</ul>` : ""}
    ${us.length ? `<p class="nlab">이해 · 설명할 수 있으면 돼요</p><dl class="ulist">${us.map(u => `<dt>${esc(u.q)}${flagTag(u.flag)}</dt><dd>${parts(u.a).map(p => p[0] === "{" ? `<b class="kw${NV.hide ? " cover" : ""}">${esc(p.slice(1, -1))}</b>` : esc(p)).join("")}</dd>`).join("")}</dl>` : ""}
    ${!q && n.read && n.read.length ? `<details class="read"><summary>읽을거리 · 외우지 않아도 돼요</summary><ul>${n.read.map(r => `<li>${esc(r)}</li>`).join("")}</ul></details>` : ""}
  </section>`;
}

function notes() {
  const q = NV.q.trim().toLowerCase();
  const decks = q ? DECK_KEYS : [NV.deck];
  const body = decks.map(d => topicsOf(d).map(t => noteTopicHTML(d, t, q)).join("")).join("");
  $("main").innerHTML = `<h1>서브노트</h1>
    <p class="muted">주제를 골라 읽어요. 빨간 글자가 답변에서 꺼낼 키워드예요.</p>
    <input type="search" id="nq" value="${esc(NV.q)}" placeholder="노트에서 찾기: AAC, 회복적 대화…" aria-label="서브노트에서 찾기" enterkeyhint="search" autocomplete="off">
    <div class="chips">${DECK_KEYS.map(d => `<button class="chip" data-nd="${d}" aria-pressed="${!q && d === NV.deck}">${esc(DECKS[d].name)}</button>`).join("")}</div>
    <div class="chips"><button class="chip" id="nHide" aria-pressed="${NV.hide}">키워드 가리기</button><button class="chip" id="nMap">마인드맵으로 보기</button></div>
    ${!q ? `<p class="toc">${topicsOf(NV.deck).map((t, i) => `<a href="#nt-${NV.deck}-${i}" data-toc="${i}">${esc(t)}</a>`).join("")}</p>` : ""}
    <div id="nbody">${body || `<p class="muted">찾은 것이 없어요.</p>`}</div>`;
  $("nq").oninput = e => {
    NV.q = e.target.value;
    const pos = e.target.selectionStart;
    notes();
    const i = $("nq"); i.focus(); try { i.setSelectionRange(pos, pos); } catch (err) { /* 일부 브라우저는 search 입력에서 막음 */ }
  };
  document.querySelectorAll("[data-nd]").forEach(b => { b.onclick = () => { NV.deck = b.dataset.nd; NV.q = ""; notes(); }; });
  $("nHide").onclick = () => { NV.hide = !NV.hide; notes(); };
  $("nMap").onclick = () => { MM.deck = NV.deck; go("map"); };
  document.querySelectorAll("[data-toc]").forEach(a => { a.onclick = e => {
    e.preventDefault();
    const el = $("nt-" + NV.deck + "-" + a.dataset.toc);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }; });
  document.querySelectorAll("[data-play]").forEach(b => { b.onclick = () => {
    const sec = b.closest(".nt"); const d = sec.id.split("-")[1];
    startAuto(topicPlayIds(d, b.dataset.play), b.dataset.play, { free: true });
  }; });
  /* 가린 키워드는 누르면 보인다 */
  document.querySelectorAll("#nbody .cover").forEach(k => { k.onclick = () => k.classList.remove("cover"); });
  if (NV.jump) {
    const el = $("nt-" + NV.deck + "-" + topicsOf(NV.deck).indexOf(NV.jump));
    NV.jump = "";
    if (el) setTimeout(() => el.scrollIntoView({ block: "start" }), 30);
  }
}
