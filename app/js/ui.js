/* ui.js — 공통 화면 조각: 알림, 시트(휴대폰은 아래에서, 넓은 화면은 오른쪽에서), 카드·주제 시트, 통합 찾기. */
"use strict";

/* 카드 출처 표시: 책(서진·박해인)에서 정리한 것은 '책 정리', 생활법령·경기도교육청·국립특수교육원·교육부 자료로 확인해 넣은 것은 '공식 자료', 나머지(원래 자료 모음)는 '자료 모음' */
function srcLabel(src) { return (/서진|박해인/.test(src) ? "책 정리 " : /생활법령|법제처|경기도교육청|국립특수교육원|교육부/.test(src) ? "공식 자료 " : "자료 모음 ") + src; }

function toast(t) {
  const e = $("toast");
  e.textContent = t; e.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { e.hidden = true; }, 1800);
}
function haptic(ms) { try { if (S.set.haptic !== false && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 진동이 없는 기기 */ } }

/* 첫 글자는 그대로, 나머지는 초성만 남긴 힌트 */
const CHOSUNG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
function chosung(t) {
  return [...t].map((ch, i) => {
    const c = ch.charCodeAt(0) - 44032;
    if (i === 0 || c < 0 || c > 11171) return ch;
    return CHOSUNG[Math.floor(c / 588)];
  }).join("");
}

/* 해석·예시·2026 기준 같은 꼬리표. 자료의 구분을 화면에서도 지킨다. */
function flagTag(f) { return f ? `<span class="flag">${esc(f)}</span>` : ""; }

/* ---------- 시트 ---------- */
function sheet(html) {
  let w = $("sheetw");
  if (!w) {
    w = document.createElement("div");
    w.id = "sheetw"; w.className = "sheet-wrap";
    w.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true"></div>`;
    document.body.appendChild(w);
    w.querySelector(".scrim").onclick = () => closeSheet();
  }
  const s = w.querySelector(".sheet");
  s.innerHTML = `<button class="sheet-x" aria-label="닫기">✕</button>${html}`;
  s.querySelector(".sheet-x").onclick = () => closeSheet();
  clearTimeout(sheet.t);
  w.hidden = false;
  requestAnimationFrame(() => w.classList.add("on"));
  s.scrollTop = 0;
  return s;
}
function closeSheet(now) {
  const w = $("sheetw");
  if (!w || w.hidden) return;
  w.classList.remove("on");
  if (now) { w.hidden = true; return; }
  sheet.t = setTimeout(() => { w.hidden = true; }, 220);
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

/* 카드 한 장을 문장 그대로 보여 주는 줄(목록·시트·노트에서 씀) */
function cardLine(c, hide) {
  return parts(c.q).map(p => p[0] === "{" ? `<b class="kw${hide ? " cover" : ""}">${esc(p.slice(1, -1))}</b>` : esc(p)).join("");
}

function cardSheet(id) {
  const c = BY[id];
  let shown = false;
  const draw = () => {
    const st = statusOf(id);
    const q = parts(c.q).map(p => p[0] === "{" ? `<button class="blank${shown ? " on" : ""}">${esc(p.slice(1, -1))}</button>` : esc(p)).join("");
    const s = sheet(`<p class="crumbs">${esc(DECKS[c.deck].name)} › ${esc(c.topic)}</p>
      <p class="tagline"><span>${c.stage}회독</span><span class="st-txt st-${st}">${STATUS[st]}</span>${flagTag(c.flag)}</p>
      <p class="q">${q}</p>
      ${shown && c.note ? `<p class="hint">${esc(c.note)}</p>` : ""}
      <div class="sheet-acts">
        ${shown ? "" : `<button class="btn primary" id="shReveal">답 보기</button>`}
        <button class="btn" id="shStudy">이 주제 채점 학습</button>
        <button class="btn" id="shAuto">▶ 이 주제 자동 재생</button>
        <button class="btn" id="shQs">이 카드가 쓰이는 문항</button>
        <button class="star" id="shStar" aria-pressed="${!!S.star[id]}" aria-label="별표">★</button>
      </div>
      <p class="src">${esc(srcLabel(c.src))}</p>`);
    s.querySelectorAll(".blank").forEach(b => { b.onclick = () => {
      b.classList.add("on"); haptic(6);
      if (![...s.querySelectorAll(".blank")].some(x => !x.classList.contains("on"))) { shown = true; draw(); }
    }; });
    if ($("shReveal")) $("shReveal").onclick = () => { shown = true; haptic(8); draw(); };
    const ids = cardsOf(c.deck, c.topic).map(x => x.id);
    const from = [id, ...ids.filter(x => x !== id)];
    $("shStudy").onclick = () => { closeSheet(true); startSession({ ids: from, all: true }, true); };
    $("shAuto").onclick = () => { closeSheet(true); startAuto(topicPlayIds(c.deck, c.topic), c.topic, { free: true }); };
    $("shQs").onclick = () => { closeSheet(true); IVF.group = "all"; IVF.card = id; IVF.topic = ""; iv = null; go("iv"); };
    $("shStar").onclick = () => {
      if (S.star[id]) delete S.star[id]; else S.star[id] = 1;
      save(); $("shStar").setAttribute("aria-pressed", !!S.star[id]);
    };
  };
  draw();
}

/* 그 주제의 키워드 카드가 쓰이는 문항(인풋에서 아웃풋으로 잇기) */
function relatedQs(deck, topic) {
  return QS.filter(q => q.cards.some(id => BY[id] && BY[id].deck === deck && BY[id].topic === topic));
}

/* 주제 자동 재생용: 그 주제의 키워드 카드 다음에 이해 항목 */
function topicPlayIds(deck, topic) {
  return cardsOf(deck, topic).map(c => c.id).concat(undOf(deck, topic).map(c => c.id));
}

function topicSheet(deck, topic) {
  const cs = cardsOf(deck, topic), us = undOf(deck, topic);
  const p = prog(cs.map(c => c.id));
  const n = NOTES[deck + "|" + topic];
  const rel = relatedQs(deck, topic).length;
  const s = sheet(`<p class="crumbs">${esc(DECKS[deck].name)}</p>
    <h2 class="sheet-h">${esc(topic)}</h2>
    ${n && n.summary ? `<p class="sum">${esc(n.summary)}</p>` : ""}
    ${n && n.caution ? `<p class="caution">${esc(n.caution)}</p>` : ""}
    ${cs.length ? stackbar(p) + `<p class="muted small">키워드 ${p.total}장 · 익힘 ${p.passed}${p.retry ? ` · 다시 ${p.retry}` : ""}${p.unseen ? ` · 안 봄 ${p.unseen}` : ""} · 이해 ${us.length}개</p>` : `<p class="muted small">이해 ${us.length}개 (채점 없는 자동암기)</p>`}
    <div class="sheet-acts">
      ${cs.length ? `<button class="btn primary" id="tsStudy">채점 학습</button>` : ""}
      <button class="btn${cs.length ? "" : " primary"}" id="tsAuto">▶ 자동 재생</button>
      <button class="btn" id="tsNote">서브노트에서 읽기</button>
      ${rel ? `<button class="btn" id="tsQs">관련 문항 ${rel}개로 말해 보기</button>` : ""}
    </div>
    <ul class="kids">${cs.map(c => `<li><button data-cid="${c.id}"><i class="dot st-${statusOf(c.id)}"></i><span>${cardLine(c, true)}</span></button></li>`).join("")}</ul>
    ${us.length ? `<p class="muted small" style="margin:14px 0 4px">이해 자동암기</p><ul class="kids und">${us.map(u => `<li><span>${esc(u.q)}</span></li>`).join("")}</ul>` : ""}`);
  if ($("tsStudy")) $("tsStudy").onclick = () => { closeSheet(true); startSession({ deck, topic, all: true }, true); };
  $("tsAuto").onclick = () => { closeSheet(true); startAuto(topicPlayIds(deck, topic), topic, { free: true }); };
  $("tsNote").onclick = () => { closeSheet(true); NV.deck = deck; NV.q = ""; NV.stage = 0; NV.jump = topic; go("notes"); };
  if ($("tsQs")) $("tsQs").onclick = () => { closeSheet(true); IVF.group = "all"; IVF.card = ""; IVF.topic = deck + "|" + topic; iv = null; go("iv"); };
  s.querySelectorAll("[data-cid]").forEach(b => { b.onclick = () => cardSheet(b.dataset.cid); });
}

/* ---------- 통합 찾기: 키워드 카드 · 이해 · 문항 ---------- */
function searchSheet() {
  const s = sheet(`<h2 class="sheet-h">찾기</h2>
    <input type="search" id="gq" placeholder="예: AAC, 회복적 대화, 꿈담채" aria-label="찾을 말" enterkeyhint="search" autocomplete="off">
    <div id="gres"><p class="muted small">키워드 카드, 이해, 면접 문항에서 함께 찾아요.</p></div>`);
  const run = () => {
    const q = $("gq").value.trim().toLowerCase();
    if (!q) { $("gres").innerHTML = `<p class="muted small">키워드 카드, 이해, 면접 문항에서 함께 찾아요.</p>`; return; }
    const has = t => String(t).toLowerCase().includes(q);
    const cs = CARDS.filter(c => has(plain(c.q)) || has(c.note) || has(c.topic)).slice(0, 20);
    const us = UND.filter(u => has(u.q) || has(plain(u.a))).slice(0, 12);
    const qs = QS.filter(x => has(x.prompt) || has(x.title) || x.kw.some(has)).slice(0, 12);
    if (!cs.length && !us.length && !qs.length) { $("gres").innerHTML = `<p class="muted small">찾은 것이 없어요. 다른 말로 찾아보세요.</p>`; return; }
    $("gres").innerHTML =
      (cs.length ? `<p class="reslab">키워드 카드 ${cs.length}</p><ul class="kids">${cs.map(c => `<li><button data-cid="${c.id}"><i class="dot st-${statusOf(c.id)}"></i><span>${cardLine(c)}</span></button></li>`).join("")}</ul>` : "") +
      (us.length ? `<p class="reslab">이해 ${us.length}</p><ul class="kids und">${us.map(u => `<li><span><b>${esc(u.q)}</b><br>${hl(u.a)}</span></li>`).join("")}</ul>` : "") +
      (qs.length ? `<p class="reslab">면접 문항 ${qs.length}</p><ul class="kids">${qs.map(x => `<li><button data-qid="${x.id}"><span><b>${esc(x.label)}</b> ${esc(x.title)}</span></button></li>`).join("")}</ul>` : "");
    s.querySelectorAll("[data-cid]").forEach(b => { b.onclick = () => cardSheet(b.dataset.cid); });
    s.querySelectorAll("[data-qid]").forEach(b => { b.onclick = () => { closeSheet(true); ivStart([b.dataset.qid], "one"); }; });
  };
  $("gq").oninput = run;
  setTimeout(() => { try { $("gq").focus(); } catch (e) { /* 보이지 않으면 넘어감 */ } }, 60);
}
