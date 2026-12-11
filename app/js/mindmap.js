/* mindmap.js — 마인드맵: 영역(뿌리) → 주제 → 키워드 카드. 가지는 CSS 선으로 그려 좁은 화면에서도 겹치지 않는다.
   노드를 누르면 주제·카드 시트가 열린다. 색 점은 학습 상태. */
"use strict";

const MM = { deck: "policy", open: {}, filter: "all", init: false };

function mmPass(id) {
  const s = statusOf(id), f = MM.filter;
  if (f === "todo") return s === "unseen";
  if (f === "weak") return s === "retry" || s === "shaky";
  if (f === "star") return !!S.star[id];
  if (f === "r1") return BY[id].stage === 1;
  return true;
}
function mmOpenAll(deck, on) { topicsOf(deck).forEach(t => { if (on) MM.open[deck + "|" + t] = 1; else delete MM.open[deck + "|" + t]; }); }

function mindmap() {
  const d = MM.deck;
  if (!MM.init) { MM.init = true; DECK_KEYS.forEach(x => mmOpenAll(x, true)); }
  const p = prog(cardsOf(d).map(c => c.id));
  const branches = topicsOf(d).map(t => {
    const cs = cardsOf(d, t).filter(c => mmPass(c.id));
    const us = undOf(d, t);
    if (MM.filter !== "all" && !cs.length) return "";
    const pt = prog(cardsOf(d, t).map(c => c.id));
    const open = !!MM.open[d + "|" + t];
    return `<li class="mm-branch">
      <div class="mm-topic">
        <button class="mm-node tnode" data-mt="${esc(t)}"><b>${esc(t)}</b><small>${cs.length ? `키워드 ${pt.total} · 익힘 ${pt.passed}` : `이해 ${us.length}`}</small></button>
        ${cs.length ? `<button class="fold" data-fold="${esc(t)}" aria-label="${open ? "접기" : "펼치기"}">${open ? "−" : "+"}</button>` : ""}
      </div>
      ${open && cs.length ? `<ul class="mm-cards">${cs.map(c => `<li><button class="mm-node cnode" data-mc="${c.id}">
          <i class="dot st-${statusOf(c.id)}"></i>
          <span class="pills">${kwsOf(c.q).map(k => `<span class="pill">${esc(k)}</span>`).join("")}</span>
          ${S.star[c.id] ? `<span class="mstar" aria-label="별표">★</span>` : ""}
        </button></li>`).join("")}</ul>` : ""}
    </li>`;
  }).join("");
  $("main").innerHTML = `<h1>마인드맵</h1>
    <p class="muted">영역 → 주제 → 키워드로 펼쳐 봐요. 노드를 누르면 자세히 볼 수 있어요.</p>
    <div class="chips">${DECK_KEYS.map(x => `<button class="chip" data-unit="${x}" aria-pressed="${x === d}">${esc(deckLabel(x))}</button>`).join("")}</div>
    <div class="mmtools">
      <select id="mmf" aria-label="보기 필터">${[["all", "전체"], ["r1", "1회독만"], ["todo", "안 본 것"], ["weak", "다시·헷갈림"], ["star", "별표"]].map(([v, l]) => `<option value="${v}" ${MM.filter === v ? "selected" : ""}>${l}</option>`).join("")}</select>
      <button class="chip" id="mmAll">모두 펼치기</button><button class="chip" id="mmNone">모두 접기</button>
      <button class="chip" id="mmNotes">서브노트로 보기</button>
    </div>
    <div class="mm">
      <div class="mm-root"><b>${esc(DECKS[d].name)}</b><small>${esc(DECKS[d].sub)} · 키워드 ${p.total} · 익힘 ${p.passed}</small></div>
      <ul class="mm-tree">${branches || `<li class="muted small">이 조건에 맞는 카드가 없어요.</li>`}</ul>
    </div>
    <p class="legend">${["passed", "learning", "shaky", "retry", "unseen"].map(k => `<span><i class="dot st-${k}"></i>${STATUS[k]}</span>`).join("")}</p>`;
  document.querySelectorAll("[data-unit]").forEach(b => { b.onclick = () => { MM.deck = b.dataset.unit; haptic(6); mindmap(); }; });
  $("mmf").onchange = e => { MM.filter = e.target.value; mindmap(); };
  $("mmAll").onclick = () => { mmOpenAll(d, true); mindmap(); };
  $("mmNone").onclick = () => { mmOpenAll(d, false); mindmap(); };
  $("mmNotes").onclick = () => { NV.deck = d; NV.q = ""; go("notes"); };
  document.querySelectorAll("[data-fold]").forEach(b => { b.onclick = () => {
    const k = d + "|" + b.dataset.fold;
    if (MM.open[k]) delete MM.open[k]; else MM.open[k] = 1;
    mindmap();
  }; });
  document.querySelectorAll("[data-mt]").forEach(b => { b.onclick = () => topicSheet(d, b.dataset.mt); });
  document.querySelectorAll("[data-mc]").forEach(b => { b.onclick = () => cardSheet(b.dataset.mc); });
}
