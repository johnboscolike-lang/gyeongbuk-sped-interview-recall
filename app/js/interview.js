/* interview.js — 면접 연습.
   한 문항 연습: (구상형이면 구상실 10분) → 답변(시간 재기, 즉답형은 첫 문장까지 걸린 시간) → 돌아보기(답안 틀·키워드·자체평가).
   실전 세트: 구상실 10분 → 평가실 15분 동안 구상형 1 + 즉답형 3(평가원 2 · 경북 1)을 정해진 멘트 순서로.
   채점은 자료 모음 5장의 자체평가표(6항목 × 3점 → 60점 환산)를 그대로 쓴다. 공식 평가표가 아니다. */
"use strict";

const IVF = { group: "all", card: "", topic: "", region: "" };
let iv = null;
let ivTimer = null;
let ivRec = null;

const IV_GROUPS = ["구상형", "즉답·평가원형", "즉답·경북형", "시책 카드 문제", "기출·책 해설"];
const IV_EXAM = "기출·책 해설";
const IV_REGIONS = ["평가원", "경북", "대구", "서울", "경기", "강원"];
const PREP_SEC = 600;                 // 구상실 10분
const ROOM_SEC = 900;                 // 평가실 15분
const SET_TARGET = [270, 180, 180, 210]; // 최근 계획의 배분 예시: 구상 4:30 · 즉답 3:00 · 3:00 · 시책 3:30
const RUBRIC = [
  ["문항 완주·요구 충족", "요구한 개수만큼 모두 답했는가"],
  ["구조", "두괄식인가, 조건 순서·개수를 맞췄는가"],
  ["특수교육 전문성", "IEP·AAC·PBS·통합교육 개념을 바르게 썼는가"],
  ["경북 시책 연결", "시책을 억지 없이 연결했는가"],
  ["인성·태도", "공감, 책임감, 윤리가 드러나는가"],
  ["전달·시간", "첫 문장 5초 시작, 속도, 시선, 군말, 시간 안에 끝냈는가"]
];
const to60 = sum => Math.round(sum / 18 * 60 * 10) / 10;
const norm = t => String(t).toLowerCase().replace(/[\s·,.'"‘’“”()\-→]/g, "");

function ivLeave() {
  clearInterval(ivTimer); ivTimer = null;
  if (ivRec) { try { ivRec.onend = null; ivRec.stop(); } catch (e) { /* 이미 멈춤 */ } ivRec = null; }
  iv = null;
}
function beep() {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ctx = new A(), o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.6);
  } catch (e) { /* 소리를 못 내면 넘어감 */ }
}
function pickSet() {
  const from = f => shuffled(QS.filter(f));
  const g = from(q => q.group === "구상형")[0];
  const e = from(q => q.group === "즉답·평가원형").slice(0, 2);
  const k = from(q => q.group === "즉답·경북형" || q.group === "시책 카드 문제")[0];
  return [g, e[0], e[1], k].map(q => q.id);
}
function ivStart(ids, mode) {
  ivLeave();
  const first = QBY[ids[0]];
  iv = {
    mode, ids, i: 0,
    phase: first.type === "구상형" ? "prep" : "answer",
    t0: Date.now(), room0: 0, memo: "",
    secs: [], first: [], text: [], firstAt: 0,
    said: {}, rub: [0, 0, 0, 0, 0, 0], fix: "", log: { time: "", finish: "", speech: "" }, cut: false
  };
  if (iv.phase === "answer" && mode === "set") iv.room0 = Date.now();
  go("iv");
}
const opener = (q, n) => q.type === "구상형" ? "구상형 문항에 대하여 말씀드리겠습니다." : `즉답형 ${n || "○"}번 문항에 대하여 말씀드리겠습니다.`;
const targetSec = () => iv.mode === "set" ? SET_TARGET[iv.i] : QBY[iv.ids[iv.i]].sec;

function promptCard(q, extra) {
  return `<article class="card qcard">
    <p class="tagline"><span>${esc(q.label)} · ${q.type}</span><span class="flag">${q.group === IV_EXAM ? "책 기출 · 후기 복기" : "자체 제작 예상 문항"}</span></p>
    <p class="prompt">${esc(q.prompt)}</p>
    ${q.parts.length > 1 ? `<ol class="qparts">${q.parts.map(p => `<li>${esc(p)}</li>`).join("")}</ol>` : ""}
    ${extra || ""}
  </article>`;
}
function framesHTML(q) {
  return (q.frames.map(f => `<div class="frame"><p class="frh">${esc(f.from)}</p><ul>${f.lines.map(l => `<li>${esc(l)}</li>`).join("")}</ul></div>`).join("")) +
    (q.model ? `<div class="frame"><p class="frh">답변 예시 · 40~60초 연습용</p><p class="model">${esc(q.model)}</p></div>` : "") +
    (q.example ? `<div class="frame"><p class="frh">특수학급 예시</p><p class="model">${esc(q.example)}</p></div>` : "") +
    (q.link ? `<p class="muted small">경북 연결: ${esc(q.link)}</p>` : "");
}

/* ---------- 목록 ---------- */
function ivList() {
  const f = IVF;
  const round = /^r[123]$/.test(f.group) ? +f.group[1] : 0;
  const [td, tt] = f.topic ? f.topic.split("|") : [];
  const inTopic = f.topic ? relatedQs(td, tt) : null;
  const regionOk = q => !f.region || f.group !== IV_EXAM || (f.region === "그 밖" ? !IV_REGIONS.includes(q.region) : q.region === f.region);
  const list = QS.filter(q => (f.group === "all" || q.group === f.group || q.stage === round) && (!f.card || q.cards.includes(f.card)) && (!inTopic || inTopic.includes(q)) && regionOk(q));
  const exN = QS.filter(q => q.group === IV_EXAM).length;
  const last = S.sets.slice(-1)[0];
  $("main").innerHTML = `<h1>면접</h1>
    <p class="muted">예상 문항 ${QS.length - exN}개와 책에 실린 기출 ${exN}개. 기출은 응시자 후기로 복기한 문항이고 답안 틀은 책 해설의 키워드 분석이에요. 둘 다 채점 기준은 아니에요.</p>
    <section class="today setbox">
      <small>실전 세트</small>
      <p class="setd">구상실 10분 → 평가실 15분 · 구상형 1 + 즉답형 3(평가원 2 · 경북 1)</p>
      <p class="row muted">${last ? `<span>최근 ${last.score ? to60(last.score) + "점" : "채점 안 함"} · ${last.done}/4문항 · ${mmss(last.total)}</span>` : "<span>정해진 멘트와 순서 그대로, 시간은 스스로 나눠요</span>"}</p>
      <div class="herob"><button class="btn primary" id="setGo">실전 세트 시작</button></div>
    </section>
    <div class="chips">
      <button class="chip" data-g="all" aria-pressed="${f.group === "all" && !f.card && !f.topic}">전체 ${QS.length}</button>
      ${IV_GROUPS.map(g => `<button class="chip" data-g="${g}" aria-pressed="${f.group === g}">${g} ${QS.filter(q => q.group === g).length}</button>`).join("")}
      ${f.group === IV_EXAM ? `</div><div class="chips"><span class="fl">지역</span>${["", ...IV_REGIONS, "그 밖"].map(r => `<button class="chip" data-rg="${r}" aria-pressed="${(f.region || "") === r}">${r || "전체"}</button>`).join("")}` : ""}
      ${round ? `<button class="chip" data-g="all" aria-pressed="true">${round}회독 범위 ✕</button>` : ""}
      ${f.card ? `<button class="chip" id="ivCardX" aria-pressed="true">고른 카드가 쓰이는 문항 ✕</button>` : ""}
      ${f.topic ? `<button class="chip" id="ivTopicX" aria-pressed="true">‘${esc(tt)}’ 관련 문항 ✕</button>` : ""}
    </div>
    <div class="chips"><span class="fl">인풋</span><button class="chip" id="ivPlay">▶ 이 목록 답안 틀 자동 재생</button><button class="chip" id="ivRead">답안 틀 읽기</button></div>
    <p class="muted small">아웃풋: 문항을 누르면 시간을 재며 말해 보고, 자료의 답안 틀과 맞춰 봐요.</p>
    <div class="qlist">${list.map(q => {
      const a = (S.att[q.id] || []).slice(-1)[0];
      return `<button class="qrow" data-q="${q.id}">
        <span class="qh"><b>${esc(q.label)}</b><span class="muted small">${q.type} · 목표 ${mmss(q.sec)}</span></span>
        <span class="qt">${esc(q.title)}</span>
        <span class="muted small">${a ? `최근 ${mmss(a.sec)}${a.score ? ` · 자체평가 ${a.score}/18` : ""} · ${(S.att[q.id] || []).length}번 답함` : "아직 답하지 않았어요"}</span>
      </button>`;
    }).join("") || `<p class="muted">해당하는 문항이 없어요.</p>`}</div>`;
  $("setGo").onclick = () => ivStart(pickSet(), "set");
  document.querySelectorAll("[data-g]").forEach(b => { b.onclick = () => { IVF.group = b.dataset.g; IVF.card = ""; IVF.topic = ""; IVF.region = ""; ivList(); }; });
  document.querySelectorAll("[data-rg]").forEach(b => { b.onclick = () => { IVF.region = b.dataset.rg; ivList(); }; });
  if ($("ivCardX")) $("ivCardX").onclick = () => { IVF.card = ""; ivList(); };
  if ($("ivTopicX")) $("ivTopicX").onclick = () => { IVF.topic = ""; ivList(); };
  $("ivPlay").onclick = () => startAuto(list.map(q => q.id), "예상 문항 답안 틀", { free: true });
  $("ivRead").onclick = () => { NV.deck = NOTE_QS; NV.q = ""; NV.stage = 0; go("notes"); };
  document.querySelectorAll("[data-q]").forEach(b => { b.onclick = () => ivStart([b.dataset.q], "one"); });
}

/* ---------- 구상실 ---------- */
function ivPrep() {
  const q = QBY[iv.ids[0]];
  $("main").innerHTML = `<div class="ivtop"><b>구상실 · 10분</b><button class="lnk" id="ivQuit">그만두기</button></div>
    <div class="clock" id="ivClock">${mmss(PREP_SEC)}</div>
    <div class="bar"><i id="ivBar" style="width:0%"></i></div>
    <p class="muted small center">조건에 동그라미 → 답변 뼈대 → 키워드로 채우기 → 입 속으로 리허설</p>
    ${promptCard(q)}
    ${iv.mode === "set" ? `<p class="muted small">구상실에서는 구상형만 볼 수 있어요. 즉답형 3문항은 평가실에서 차례로 나와요.</p>` : ""}
    <textarea id="ivMemo" class="memo" placeholder="문제지 메모 연습: 문장 말고 키워드 3~5개만">${esc(iv.memo)}</textarea>
    <div class="acts ivgo"><button class="btn primary wide" id="ivGo">${iv.mode === "set" ? "평가실로 · 답변 시작" : "답변 시작"}</button></div>`;
  $("ivMemo").oninput = e => { iv.memo = e.target.value; };
  $("ivQuit").onclick = () => { ivLeave(); interview(); };
  $("ivGo").onclick = () => {
    iv.phase = "answer"; iv.t0 = Date.now(); iv.firstAt = 0;
    if (iv.mode === "set") iv.room0 = Date.now();
    interview(); window.scrollTo(0, 0);
  };
  const t0 = iv.t0;
  clearInterval(ivTimer);
  ivTimer = setInterval(() => {
    if (!iv || iv.phase !== "prep") return;
    const el = (Date.now() - t0) / 1000, left = PREP_SEC - el;
    const c = $("ivClock"); if (!c) return;
    c.textContent = left > 0 ? mmss(left) : "구상 시간 끝";
    c.classList.toggle("over", left <= 0);
    $("ivBar").style.width = Math.min(100, el / PREP_SEC * 100) + "%";
  }, 250);
}

/* ---------- 답변 ---------- */
function ivAnswer() {
  const q = QBY[iv.ids[iv.i]], n = iv.ids.length, tgt = targetSec();
  const isSet = iv.mode === "set", quick = q.type === "즉답형";
  const canRec = !FRAMED && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  $("main").innerHTML = `<div class="ivtop"><b>${isSet ? `평가실 · ${iv.i + 1} / ${n}` : "답변"}</b><button class="lnk" id="ivQuit">그만두기</button></div>
    ${isSet ? `<p class="roomleft">남은 시간 <b id="ivRoom">${mmss(ROOM_SEC)}</b></p>` : ""}
    <p class="opener">“${esc(opener(q, isSet ? iv.i : 0))}” → 답변 → “이상입니다.”</p>
    <div class="clock" id="ivClock">0:00</div>
    <div class="bar"><i id="ivBar" style="width:0%"></i></div>
    <p class="muted small center">목표 ${mmss(tgt)}${quick ? " · 첫 문장은 5초 안에" : ""}</p>
    ${promptCard(q, q.type === "구상형" && iv.memo.trim() ? `<div class="mymemo"><b>내 메모</b><p>${esc(iv.memo)}</p></div>` : "")}
    <details class="panel"><summary>답을 글로 남기기 (선택)</summary>
      <textarea id="ivText" class="memo" placeholder="말한 내용을 적거나 받아쓰기를 켜면, 돌아보기에서 키워드를 자동으로 표시해 줘요">${esc(iv.text[iv.i] || "")}</textarea>
      ${canRec ? `<button class="chip" id="ivRecB" aria-pressed="false">받아쓰기</button>` : `<p class="muted small">여기서는 받아쓰기를 쓸 수 없어요. 직접 적을 수 있어요.</p>`}
    </details>
    <div class="acts two ivgo">
      ${quick ? `<button class="btn" id="ivFirst">첫 문장 시작<small id="ivFirstT">0초</small></button>` : ""}
      <button class="btn primary${quick ? "" : " wide"}" id="ivDone">이상입니다<small>${isSet && iv.i < n - 1 ? "다음 문항으로" : "답변 끝"}</small></button>
    </div>`;
  $("ivQuit").onclick = () => { ivLeave(); interview(); };
  $("ivText").oninput = e => { iv.text[iv.i] = e.target.value; };
  if ($("ivRecB")) $("ivRecB").onclick = ivRecToggle;
  if ($("ivFirst")) $("ivFirst").onclick = () => {
    if (iv.firstAt) return;
    iv.firstAt = Date.now();
    const b = $("ivFirst"); b.disabled = true; b.firstChild.textContent = "첫 문장";
    haptic(8);
  };
  $("ivDone").onclick = () => ivNextQ(false);
  const t0 = iv.t0;
  clearInterval(ivTimer);
  ivTimer = setInterval(() => {
    if (!iv || iv.phase !== "answer") return;
    const el = (Date.now() - t0) / 1000;
    const c = $("ivClock"); if (!c) return;
    c.textContent = mmss(el);
    c.classList.toggle("over", el > tgt);
    $("ivBar").style.width = Math.min(100, el / tgt * 100) + "%";
    $("ivBar").classList.toggle("over", el > tgt);
    const ft = $("ivFirstT");
    if (ft) {
      const s = ((iv.firstAt || Date.now()) - t0) / 1000;
      ft.textContent = Math.floor(s) + "초";
      ft.classList.toggle("over", s > 5);
    }
    if (isSet) {
      const left = ROOM_SEC - (Date.now() - iv.room0) / 1000;
      const r = $("ivRoom");
      if (r) { r.textContent = mmss(left); r.classList.toggle("over", left < 60); }
      if (left <= 0) { beep(); toast("종료음 · 답변 도중이라도 끝나요"); ivNextQ(true); }
    }
  }, 250);
}
/* 한 문항을 마치고 다음으로. cut = 종료음으로 끊김 */
function ivNextQ(cut) {
  const now = Date.now();
  iv.secs[iv.i] = Math.round((now - iv.t0) / 1000);
  iv.first[iv.i] = iv.firstAt ? Math.round((iv.firstAt - iv.t0) / 100) / 10 : null;
  if (ivRec) { try { ivRec.onend = null; ivRec.stop(); } catch (e) { /* 이미 멈춤 */ } ivRec = null; }
  if (cut) { iv.cut = true; iv.doneCount = iv.i; }
  if (!cut && iv.mode === "set" && iv.i < iv.ids.length - 1) {
    iv.i++; iv.t0 = now; iv.firstAt = 0;
    interview(); window.scrollTo(0, 0);
    return;
  }
  if (!cut) iv.doneCount = iv.ids.length;
  iv.total = iv.mode === "set" ? Math.min(ROOM_SEC, Math.round((now - iv.room0) / 1000)) : iv.secs[0];
  clearInterval(ivTimer); ivTimer = null;
  /* 글로 남긴 답에서 키워드를 찾아 미리 표시 */
  iv.ids.forEach((id, i) => {
    const T = norm(iv.text[i] || "");
    if (T) QBY[id].kw.forEach(k => { if (T.includes(norm(k))) iv.said[id + "|" + k] = 1; });
  });
  iv.phase = "review";
  interview(); window.scrollTo(0, 0);
}
function ivRecToggle() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  const b = $("ivRecB");
  if (ivRec) { try { ivRec.onend = null; ivRec.stop(); } catch (e) { /* 이미 멈춤 */ } ivRec = null; if (b) b.setAttribute("aria-pressed", "false"); return; }
  try {
    const r = new R();
    r.lang = "ko-KR"; r.continuous = true; r.interimResults = false;
    r.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue;
        const ta = $("ivText");
        if (ta && iv) { ta.value = (ta.value + " " + e.results[i][0].transcript).trim(); iv.text[iv.i] = ta.value; }
      }
    };
    r.onerror = () => { toast("받아쓰기를 시작하지 못했어요"); };
    r.onend = () => { if (ivRec === r) { try { r.start(); } catch (e) { ivRec = null; } } };
    r.start(); ivRec = r;
    if (b) b.setAttribute("aria-pressed", "true");
  } catch (e) { toast("받아쓰기를 시작하지 못했어요"); }
}

/* ---------- 돌아보기 ---------- */
function rubricHTML() {
  const sum = iv.rub.reduce((a, b) => a + b, 0), full = iv.rub.every(x => x);
  return `<div class="rubric">${RUBRIC.map(([nm, d], i) => `<div class="rb">
      <div class="rbt"><b>${nm}</b><small class="muted">${d}</small></div>
      <div class="seg" role="group" aria-label="${nm} 점수">${[1, 2, 3].map(v => `<button data-rb="${i}" data-v="${v}" aria-pressed="${iv.rub[i] === v}">${v}</button>`).join("")}</div>
    </div>`).join("")}
    <p class="rbsum" id="rbSum">${full ? `합계 <b>${sum}</b> / 18 → 60점 환산 <b>${to60(sum)}</b>점` : "여섯 항목을 모두 고르면 60점으로 환산해요 (합계 ÷ 18 × 60)"}</p>
    <p class="muted small">자료의 목표는 면접 환산 54점 이상(60점 만점)이에요. 자체평가표는 연습용이며 공식 평가표가 아니에요.</p>
  </div>`;
}
function kwChips(q) {
  return `<div class="chips kwc">${q.kw.map(k => `<button class="chip" data-kw="${esc(q.id + "|" + k)}" aria-pressed="${!!iv.said[q.id + "|" + k]}">${esc(k)}</button>`).join("")}</div>`;
}
function ivReview() {
  const isSet = iv.mode === "set";
  const one = QBY[iv.ids[0]];
  const head = isSet
    ? `<h1>실전 세트 돌아보기</h1>
       <p class="muted">${iv.cut ? "종료음이 울려 끝났어요 · " : ""}${mmss(iv.total)} / ${mmss(ROOM_SEC)} · ${iv.doneCount}/4문항 완주</p>
       <table class="times"><thead><tr><th>문항</th><th>걸린 시간</th><th>배분 예시</th></tr></thead><tbody>${iv.ids.map((id, i) => `<tr><td>${esc(QBY[id].label)}</td><td class="${iv.secs[i] > SET_TARGET[i] ? "over" : ""}">${iv.secs[i] != null ? mmss(iv.secs[i]) : "—"}${iv.first[i] != null ? ` <small class="muted">첫 문장 ${iv.first[i]}초</small>` : ""}</td><td>${mmss(SET_TARGET[i])}</td></tr>`).join("")}</tbody></table>`
    : `<h1>돌아보기</h1>
       <p class="muted">${esc(one.label)} · <b class="${iv.secs[0] > one.sec ? "over" : ""}">${mmss(iv.secs[0])}</b> / 목표 ${mmss(one.sec)}${iv.first[0] != null ? ` · 첫 문장 <b class="${iv.first[0] > 5 ? "over" : ""}">${iv.first[0]}초</b>` : ""}</p>`;
  const body = iv.ids.map((id, i) => {
    const q = QBY[id];
    const inner = `<p class="rlab">말한 키워드를 눌러 표시해요</p>${kwChips(q)}
      ${framesHTML(q)}
      ${iv.text[i] ? `<div class="frame"><p class="frh">내가 남긴 답</p><p class="model">${esc(iv.text[i])}</p></div>` : ""}`;
    return isSet
      ? `<details class="panel qrev"${i === 0 ? " open" : ""}><summary>${esc(q.label)} · ${esc(q.title)}</summary><p class="prompt sm">${esc(q.prompt)}</p>${inner}</details>`
      : `${promptCard(q)}${inner}`;
  }).join("");
  $("main").innerHTML = `${head}
    ${body}
    <p class="caution">${iv.ids.some(id => QBY[id].group === IV_EXAM) ? "책의 기출은 응시자 후기로 복기한 문항이고, 답안 틀은 책 해설의 키워드 분석이에요. " : ""}${iv.ids.some(id => QBY[id].group !== IV_EXAM) ? "예상 문항과 답안 틀은 자체 제작이에요. " : ""}실제 출제나 채점 기준은 아니에요.</p>
    <h2>자체평가 <span class="muted small">6항목 × 3점</span></h2>
    ${rubricHTML()}
    ${isSet ? `<h2>감점 로그 3줄</h2><div class="panel set logs">
        <label>시간<input type="text" data-log="time" value="${esc(iv.log.time)}" placeholder="어느 문항에서 넘쳤나"></label>
        <label>문항 완주<input type="text" data-log="finish" value="${esc(iv.log.finish)}" placeholder="빠뜨린 요구는 없었나"></label>
        <label>발화<input type="text" data-log="speech" value="${esc(iv.log.speech)}" placeholder="첫 문장, 속도, 군말"></label>
      </div>` : ""}
    <label class="fix">이번에 고칠 점 1개<input type="text" id="ivFix" value="${esc(iv.fix)}" placeholder="한 번에 하나만"></label>
    <div class="acts">
      <button class="btn primary" id="ivSave">저장하고 목록으로</button>
      ${isSet ? "" : `<button class="btn" id="ivRetry">다시 답하기</button>`}
      <button class="btn" id="ivCards">▶ 관련 카드 자동 재생</button>
    </div>`;
  document.querySelectorAll("[data-kw]").forEach(b => { b.onclick = () => {
    const k = b.dataset.kw;
    if (iv.said[k]) delete iv.said[k]; else iv.said[k] = 1;
    b.setAttribute("aria-pressed", !!iv.said[k]);
  }; });
  document.querySelectorAll("[data-rb]").forEach(b => { b.onclick = () => {
    iv.rub[+b.dataset.rb] = +b.dataset.v;
    document.querySelectorAll(`[data-rb="${b.dataset.rb}"]`).forEach(x => x.setAttribute("aria-pressed", x === b));
    const sum = iv.rub.reduce((a, c) => a + c, 0);
    if (iv.rub.every(x => x)) $("rbSum").innerHTML = `합계 <b>${sum}</b> / 18 → 60점 환산 <b>${to60(sum)}</b>점`;
  }; });
  document.querySelectorAll("[data-log]").forEach(i => { i.oninput = e => { iv.log[i.dataset.log] = e.target.value; }; });
  $("ivFix").oninput = e => { iv.fix = e.target.value; };
  const related = () => [...new Set(iv.ids.flatMap(id => QBY[id].cards.concat(QBY[id].und)))];
  $("ivSave").onclick = () => { ivSave(); ivLeave(); toast("기록했어요"); interview(); window.scrollTo(0, 0); };
  if ($("ivRetry")) $("ivRetry").onclick = () => { ivSave(); ivStart([one.id], "one"); };
  $("ivCards").onclick = () => { const ids = related(), lab = isSet ? "세트 관련 카드" : one.label + " 관련 카드"; ivSave(); startAuto(ids, lab, { free: true }); };
}
function ivSave() {
  if (!iv || iv.saved) return;
  iv.saved = true;
  const sum = iv.rub.every(x => x) ? iv.rub.reduce((a, b) => a + b, 0) : 0;
  const now = Date.now();
  iv.ids.forEach((id, i) => {
    if (iv.secs[i] == null) return;
    const q = QBY[id];
    const said = q.kw.filter(k => iv.said[id + "|" + k]).length;
    (S.att[id] = S.att[id] || []).push({ t: now, sec: iv.secs[i], first: iv.first[i], said, kw: q.kw.length, score: iv.mode === "one" ? sum : 0, fix: iv.mode === "one" ? iv.fix.trim() : "" });
    S.att[id] = S.att[id].slice(-10);
    todayLog().iv++;
  });
  if (iv.mode === "set") {
    S.sets.push({ t: now, ids: iv.ids, secs: iv.secs, done: iv.doneCount, total: iv.total, score: sum, log: iv.log, fix: iv.fix.trim() });
    S.sets = S.sets.slice(-20);
  }
  save();
}

function interview() {
  if (!iv) { ivList(); return; }
  if (iv.phase === "prep") ivPrep();
  else if (iv.phase === "answer") ivAnswer();
  else ivReview();
}
