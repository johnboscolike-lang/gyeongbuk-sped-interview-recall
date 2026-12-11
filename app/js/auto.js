/* auto.js — 자동 재생(깜빡이): 가린 채로 n초 → 보여 주고 n초 → 다음 카드. 손을 대지 않아도 돌아간다.
   키워드 카드와 이해 항목을 함께 재생할 수 있고, free 재생은 기록을 남기지 않는다. */
"use strict";

let ap = null;          // 재생 상태
let apLock = null;      // 화면 꺼짐 방지
let apDeck = "policy";   // '주제 골라 자동 재생'에서 고른 영역

function speak(t, cb) {
  try {
    if (!("speechSynthesis" in window)) { cb(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "ko-KR"; u.rate = 1.05;
    let done = false;
    const fin = () => { if (!done) { done = true; cb(); } };
    u.onend = fin; u.onerror = fin;
    speechSynthesis.speak(u);
    setTimeout(fin, Math.max(4000, t.length * 350));
  } catch (e) { cb(); }
}
function stopSpeak() { try { speechSynthesis.cancel(); } catch (e) { /* 소리 기능이 없는 기기 */ } }
async function lockOn() { try { if (navigator.wakeLock && !apLock) apLock = await navigator.wakeLock.request("screen"); } catch (e) { /* 지원하지 않으면 넘어감 */ } }
function lockOff() { try { if (apLock) apLock.release(); } catch (e) { /* 이미 풀림 */ } apLock = null; }
function shuffled(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* opt.free = 진도·채점 기록과 상관없이 보기만 */
function startAuto(ids, label, opt) {
  ids = ids.filter(id => item(id));
  if (!ids.length) { toast("재생할 카드가 없어요"); return; }
  ap = { free: !!(opt && opt.free), base: ids.slice(), ids: S.set.shuffle ? shuffled(ids) : ids.slice(), i: 0, phase: "hide", pass: 0, again: {}, playing: true, label, miss: [], seen: 0, tok: 0, ended: false, fin: false };
  go("auto");
  lockOn();
  apStep();
}
/* 떠올리는 시간은 '회차마다 1초씩 빠르게'를 켜면 줄어든다. 이해 항목의 정답은 두 배로 보여 줄 수 있다. */
function apSec(c) {
  if (ap.phase === "hide") return S.set.speedUp ? Math.max(1, S.set.hideSec - ap.pass) : S.set.hideSec;
  if (c.qitem) return S.set.showSec * 4;
  return S.set.showSec * (c.und && S.set.undLong ? 2 : 1);
}
/* 몰라요: 4장 뒤에 한 번 더(카드당 2번까지) */
function apAgain(id) {
  if ((ap.again[id] || 0) >= 2) return;
  ap.again[id] = (ap.again[id] || 0) + 1;
  ap.ids.splice(Math.min(ap.ids.length, ap.i + 4), 0, id);
}
function apStop() {
  if (!ap) return;
  ap.playing = false; ap.tok++;
  clearTimeout(ap.tm); stopSpeak(); lockOff();
}
function apText(c, phase) {
  if (c.qitem) return phase === "hide" ? c.q : c.kw.join(", ") + ". " + c.lines.join(" ");
  if (c.und) return phase === "hide" ? c.q : plain(c.a);
  return phase === "hide" ? parts(c.q).map(p => p[0] === "{" ? " 빈칸 " : p).join("") : plain(c.q);
}
function apStep() {
  if (!ap || !ap.playing) return;
  clearTimeout(ap.tm);
  const tok = ++ap.tok;
  const c = item(ap.ids[ap.i]);
  const sec = apSec(c);
  let tDone = false, sDone = !S.set.tts;
  const next = () => { if (tok === ap.tok && tDone && sDone) apNext(); };
  ap.tm = setTimeout(() => { tDone = true; next(); }, sec * 1000);
  if (S.set.tts) speak(apText(c, ap.phase), () => { sDone = true; next(); });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const b = document.querySelector(".phase i");
    if (b) { b.style.transitionDuration = sec + "s"; b.style.width = "100%"; }
  }));
}
function apNext() {
  if (ap.phase === "hide") ap.phase = "show";
  else {
    ap.phase = "hide"; ap.seen++;
    if (!ap.free) { todayLog().a++; save(); }
    ap.i++;
    if (ap.i >= ap.ids.length) {
      ap.pass++;
      if (S.set.passes && ap.pass >= S.set.passes) { apFinish(); return; }
      ap.ids = S.set.shuffle ? shuffled(ap.base) : ap.base.slice();
      ap.i = 0;
    }
  }
  auto(); apStep();
}
function apFinish() { apStop(); ap.ended = true; ap.fin = true; auto(); }
function apJump(d) {
  if (!ap || ap.ended) return;
  ap.tok++; clearTimeout(ap.tm); stopSpeak();
  if (d < 0) { if (ap.phase === "show") ap.phase = "hide"; else if (ap.i > 0) ap.i--; }
  else if (ap.phase === "hide") ap.phase = "show";
  else {
    ap.phase = "hide"; ap.i++;
    if (ap.i >= ap.ids.length) { ap.i = ap.ids.length - 1; apFinish(); return; }
  }
  auto(); apStep();
}
function apToggle() {
  if (!ap || ap.ended) return;
  if (ap.playing) apStop(); else { ap.playing = true; lockOn(); }
  auto(); apStep();
}

/* 바로 재생할 묶음 */
function apSets() {
  const p = planToday();
  return [
    ["today", "오늘 카드", p.due.concat(p.fresh), false],
    ["r1", "1회독 핵심", mainCards().filter(c => c.stage === 1).map(c => c.id), false],
    ["r2", "2회독까지", mainCards().filter(c => c.stage <= 2).map(c => c.id), false],
    ["all", "키워드 전체", mainCards().map(c => c.id), false],
    ["und", "이해 자동암기", mainUnd().map(c => c.id), true],
    ["qs", "예상 문항 답안 틀", QS.map(q => q.id), true],
    ["miss", "모른다고 한 카드", Object.keys(S.c).filter(id => BY[id] && (S.c[id].miss || S.c[id].lapses)), false],
    ["star", "별표", Object.keys(S.star).filter(id => BY[id]), false]
  ].filter(x => x[2].length);
}
function rangeHTML(id, lab, min, max, val) {
  return `<label class="rg">${lab} <b id="${id}v">${val}초</b><input type="range" id="${id}" min="${min}" max="${max}" step="1" value="${val}"></label>`;
}

function auto() {
  const m = $("main");
  /* 재생 중 */
  if (ap && !ap.ended) {
    const c = item(ap.ids[ap.i]);
    const sh = ap.phase === "show";
    const q = c.und || c.qitem ? esc(c.q) : parts(c.q).map(p => p[0] === "{" ? `<span class="blank${sh ? " on" : ""}">${esc(p.slice(1, -1))}</span>` : esc(p)).join("");
    const sec = apSec(c);
    m.innerHTML = `<div class="bar"><i style="width:${(ap.i + (sh ? 0.5 : 0)) / ap.ids.length * 100}%"></i></div>
      <div class="meta"><span>${esc(ap.label)}${ap.free ? " · 기록 없이" : ""} · ${ap.i + 1} / ${ap.ids.length}${S.set.passes !== 1 ? ` · ${ap.pass + 1}회차${S.set.passes ? "/" + S.set.passes : ""}` : ""}</span><span>몰라요 ${ap.miss.length}</span></div>
      <article class="card autocard">
        <p class="crumbs">${c.qitem ? "예상 문항" : esc(DECKS[c.deck].name)} › ${esc(c.topic)}</p>
        <p class="tagline"><span>${c.qitem ? esc(c.label) : (c.und ? "이해" : "키워드") + " · " + c.stage + "회독"}</span>${flagTag(c.flag)}</p>
        <p class="q${c.qitem ? " qq" : " big"}${c.und ? " uq" : ""}">${q}</p>
        ${sh && c.und ? `<div class="ansbox">${hl(c.a)}</div>` : ""}
        ${sh && c.qitem ? `<div class="ansbox"><p class="kwline">${c.kw.map(k => `<b class="kw">${esc(k)}</b>`).join(" · ")}</p>${c.lines.length > 1 ? `<ul>${c.lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p>${esc(c.lines[0] || "")}</p>`}</div>` : ""}
        ${sh && c.note ? `<p class="hint">${esc(c.note)}</p>` : ""}
        <div class="phase${sh ? " sh" : ""}"><i></i></div>
        <p class="plab">${ap.playing ? (sh ? "정답 보는 중" : "떠올리는 중") : "멈춤"} · ${sec}초</p>
      </article>
      <div class="apctl"><div class="ctrl">
        <button class="btn" id="apPrev">◀ 이전</button>
        <button class="btn primary" id="apPlay">${ap.playing ? "❚❚ 멈춤" : "▶ 재생"}</button>
        <button class="btn" id="apNextB">다음 ▶</button>
      </div>
      <div class="ctrl c2">
        <button class="btn g1" id="apMiss">몰라요<small>4장 뒤에 다시</small></button>
        <button class="btn" id="apEnd">끝내기</button>
      </div></div>
      <details class="panel apset"><summary>재생 설정</summary><div class="set">
        ${rangeHTML("hs", "떠올리는 시간", 1, 12, S.set.hideSec)}
        ${rangeHTML("ss", "정답 보는 시간", 1, 12, S.set.showSec)}
        <div class="chips"><span class="fl">반복</span>${[1, 2, 3, 0].map(n => `<button class="chip" data-pass="${n}" aria-pressed="${S.set.passes === n}">${n ? n + "회" : "끝없이"}</button>`).join("")}</div>
        <div class="chips">
          <button class="chip" id="tSpd" aria-pressed="${!!S.set.speedUp}">회차마다 1초씩 빠르게</button>
          <button class="chip" id="tShuf" aria-pressed="${!!S.set.shuffle}">순서 섞기</button>
          <button class="chip" id="tTts" aria-pressed="${!!S.set.tts}">소리로 읽기</button>
          <button class="chip" id="tUl" aria-pressed="${!!S.set.undLong}">이해는 정답 2배</button>
        </div>
        <p class="muted small">카드를 누르면 바로 다음 단계로 넘어가요. 키보드: Space 멈춤·재생, ← → 이전·다음, M 몰라요</p>
      </div></details>`;
    $("apPrev").onclick = () => apJump(-1);
    $("apNextB").onclick = () => apJump(1);
    $("apPlay").onclick = apToggle;
    $("apMiss").onclick = () => {
      const id = ap.ids[ap.i];
      if (!ap.miss.includes(id)) { ap.miss.push(id); if (!ap.free && BY[id]) grade(id, 1); }
      apAgain(id);
      toast("4장 뒤에 한 번 더 나와요");
      auto();
    };
    $("apEnd").onclick = () => { apStop(); ap.ended = true; auto(); };
    m.querySelector(".autocard").onclick = e => { if (!e.target.closest("button,a,input")) apJump(1); };
    const setv = (k, v) => { S.set[k] = v; save(); };
    $("hs").oninput = e => { setv("hideSec", +e.target.value); $("hsv").textContent = e.target.value + "초"; };
    $("ss").oninput = e => { setv("showSec", +e.target.value); $("ssv").textContent = e.target.value + "초"; };
    m.querySelectorAll("[data-pass]").forEach(b => { b.onclick = () => {
      setv("passes", +b.dataset.pass);
      m.querySelectorAll("[data-pass]").forEach(x => x.setAttribute("aria-pressed", x === b));
    }; });
    [["tShuf", "shuffle"], ["tTts", "tts"], ["tUl", "undLong"], ["tSpd", "speedUp"]].forEach(([i, k]) => { $(i).onclick = () => {
      setv(k, !S.set[k]);
      $(i).setAttribute("aria-pressed", !!S.set[k]);
      if (k === "tts" && !S.set.tts) stopSpeak();
    }; });
    return;
  }
  /* 재생이 끝났거나 멈춘 뒤 */
  if (ap && ap.ended) {
    const miss = ap.miss.slice(), lab = ap.label, gradable = miss.filter(id => BY[id]);
    m.innerHTML = `<div class="card done"><h2>${esc(lab)} ${ap.fin ? "재생 끝" : "재생 멈춤"}</h2>
      <p class="muted">${ap.seen}장 봤어요${miss.length ? ` · 몰라요 ${miss.length}장` : ""}</p>
      <div class="acts">
        ${miss.length ? `<button class="btn primary" id="rm">몰라요 ${miss.length}장만 다시 재생</button>` : ""}
        ${gradable.length ? `<button class="btn" id="rs">몰라요 카드 채점하며 학습</button>` : ""}
        <button class="btn${miss.length ? "" : " primary"}" id="rr">처음부터 다시 재생</button>
        <button class="btn" id="back">자동 재생 고르기</button>
      </div></div>`;
    const base = ap.base.slice(), free = ap.free;
    if ($("rm")) $("rm").onclick = () => startAuto(miss, "몰라요 다시", { free: true });
    if ($("rs")) $("rs").onclick = () => { ap = null; startSession({ ids: gradable, all: true }, true); };
    $("rr").onclick = () => startAuto(base, lab, { free });
    $("back").onclick = () => { ap = null; auto(); };
    return;
  }
  /* 고르는 화면 */
  const est = n => Math.max(1, Math.round(n * (S.set.hideSec + S.set.showSec * 1.3) / 60));
  m.innerHTML = `<h1>자동 재생</h1>
    <p class="muted">가렸다 보여 주며 저절로 넘어가요. 보고만 있어도 되고, 떠오르지 않으면 ‘몰라요’를 눌러요.</p>
    <h2>바로 재생</h2>
    <div class="tools4">${apSets().map(([k, l, ids]) => `<button class="tool" data-aps="${k}"><b>▶ ${l}</b><small>${ids.length}장 · 약 ${est(ids.length)}분</small></button>`).join("")}</div>
    <h2>주제 골라 재생 <span class="muted small">진도·채점 기록과 상관없이</span></h2>
    <div class="chips">${DECK_KEYS.map(d => `<button class="chip" data-apd="${d}" aria-pressed="${d === apDeck}">${esc(deckLabel(d))}</button>`).join("")}</div>
    <div class="topics">${topicsOf(apDeck).map(t => `<button class="topic" data-apt="${esc(t)}"><span class="tn">▶ ${esc(t)}</span><span class="tc muted small">키워드 ${cardsOf(apDeck, t).length} · 이해 ${undOf(apDeck, t).length}</span></button>`).join("")}
      <button class="topic" data-apt=""><span class="tn">▶ ${esc(DECKS[apDeck].name)} 전체</span><span class="tc muted small">${cardsOf(apDeck).length + undOf(apDeck).length}개</span></button></div>`;
  document.querySelectorAll("[data-aps]").forEach(b => { b.onclick = () => {
    const x = apSets().find(z => z[0] === b.dataset.aps);
    if (x) startAuto(x[2], x[1], { free: x[3] });
  }; });
  document.querySelectorAll("[data-apd]").forEach(b => { b.onclick = () => { apDeck = b.dataset.apd; auto(); }; });
  document.querySelectorAll("[data-apt]").forEach(b => { b.onclick = () => {
    const t = b.dataset.apt;
    const ids = t ? topicPlayIds(apDeck, t) : topicsOf(apDeck).flatMap(x => topicPlayIds(apDeck, x));
    startAuto(ids, t || DECKS[apDeck].name, { free: true });
  }; });
}
