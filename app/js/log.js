/* log.js — 기록: 오늘·2주 통계, 자주 틀린 카드, 면접 연습 기록, 설정, 백업. */
"use strict";

function log() {
  const all = prog(CARDS.map(c => c.id));
  const l = S.log[ymd()] || { n: 0, r: 0, a: 0, iv: 0 };
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const t = dayStart() - i * DAY, k = ymd(t), x = S.log[k] || {};
    days.push({ d: new Date(t).getDate(), v: (x.n || 0) + (x.r || 0), a: x.a || 0 });
  }
  const max = Math.max(1, ...days.map(x => x.v + x.a));
  const weak = CARDS.filter(c => S.c[c.id] && (S.c[c.id].lapses || S.c[c.id].miss)).sort((a, b) => (S.c[b.id].lapses || 0) - (S.c[a.id].lapses || 0)).slice(0, 8);
  const tried = QS.filter(q => (S.att[q.id] || []).length);
  const sets = S.sets.slice(-5).reverse();
  $("main").innerHTML = `<h1>기록</h1>
    <div class="stats">
      <div><b>${l.n + l.r}</b><small>오늘 채점한 카드</small></div>
      <div><b>${l.a || 0}</b><small>오늘 자동 재생</small></div>
      <div><b>${all.passed}<span class="muted">/${all.total}</span></b><small>익힌 키워드</small></div>
      <div><b>${streak()}</b><small>연속 일수</small></div>
    </div>
    <h2>최근 2주 <span class="muted small">진한 막대 채점 · 옅은 막대 자동 재생</span></h2>
    <div class="days14" aria-hidden="true">${days.map(x => `<div class="dcol"><div class="dbar"><i class="auto" style="height:${x.a / max * 100}%"></i><i style="height:${x.v / max * 100}%"></i></div><span>${x.d}</span></div>`).join("")}</div>
    <h2>자주 모른다고 한 카드</h2>
    ${weak.length ? `<ul class="kids">${weak.map(c => `<li><button data-cid="${c.id}"><i class="dot st-${statusOf(c.id)}"></i><span>${cardLine(c)}</span></button></li>`).join("")}</ul>
      <div class="acts"><button class="btn" id="weakGo">이 카드들만 채점 학습</button></div>` : `<p class="muted">아직 없어요. 모른다고 한 카드가 여기에 모여요.</p>`}
    <h2>면접 연습</h2>
    <p class="muted">문항 ${tried.length}/${QS.length}개에 답해 봤어요 · 실전 세트 ${S.sets.length}번</p>
    ${sets.length ? `<ul class="plainlist">${sets.map(s => `<li><b>${new Date(s.t).getMonth() + 1}/${new Date(s.t).getDate()}</b> 실전 세트 · ${s.done}/4문항 · ${mmss(s.total)}${s.score ? ` · ${to60(s.score)}점` : ""}${s.fix ? `<br><span class="muted small">고칠 점: ${esc(s.fix)}</span>` : ""}</li>`).join("")}</ul>` : ""}
    <h2>설정</h2>
    <div class="panel set">
      <label>하루 새 카드 수<input type="number" id="npd" min="5" max="200" step="5" value="${S.set.newPerDay}"></label>
      <div class="chips"><span class="fl">화면</span>${[["auto", "기기 따라"], ["light", "밝게"], ["dark", "어둡게"]].map(([v, t]) => `<button class="chip" data-th="${v}" aria-pressed="${(S.set.theme || "auto") === v}">${t}</button>`).join("")}
        <button class="chip" id="hap" aria-pressed="${S.set.haptic !== false}">진동</button></div>
    </div>
    <h2>백업</h2>
    <div class="panel set">
      <p class="muted small">기록은 이 기기의 브라우저에만 저장돼요. 다른 기기로 옮기려면 파일로 받아 불러오세요.${FRAMED ? " 이 미리보기 화면에서는 파일 받기를 쓸 수 없어요." : ""}</p>
      <div class="chips">${FRAMED ? "" : `<button class="chip" id="bkOut">기록 파일로 받기</button>`}<label class="chip filebtn">기록 파일 불러오기<input type="file" id="bkIn" accept="application/json,.json" hidden></label><button class="chip danger" id="bkReset">기록 모두 지우기</button></div>
    </div>
    <h2>이 앱에 대하여</h2>
    <p class="muted small">「경북 초등특수 2차 면접 자료 모음」에서 면접 내용만 옮겼어요. 일정, 시험 일시·장소, 당일 준비물은 넣지 않았어요. 예상 문항·답변 골격·답변 예시는 모두 자체 제작이며 실제 출제나 채점 기준이 아니에요. 특수교육과의 연결은 공개된 시책에 대한 해석이에요.</p>`;
  document.querySelectorAll("[data-cid]").forEach(b => { b.onclick = () => cardSheet(b.dataset.cid); });
  if ($("weakGo")) $("weakGo").onclick = () => startSession({ ids: weak.map(c => c.id), all: true }, true);
  $("npd").onchange = e => { S.set.newPerDay = Math.max(5, Math.min(200, +e.target.value || 20)); save(); log(); };
  document.querySelectorAll("[data-th]").forEach(b => { b.onclick = () => { S.set.theme = b.dataset.th; save(); applyTheme(); log(); }; });
  $("hap").onclick = () => { S.set.haptic = S.set.haptic === false; save(); log(); };
  if ($("bkOut")) $("bkOut").onclick = () => {
    try {
      const blob = new Blob([JSON.stringify(S)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "gb-recall-" + ymd() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      toast("기록 파일을 받았어요");
    } catch (e) { toast("파일을 만들지 못했어요"); }
  };
  $("bkIn").onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const o = JSON.parse(r.result);
        if (!o || typeof o.c !== "object" || typeof o.set !== "object") throw new Error("형식");
        localStorage.setItem(STORE_KEY, JSON.stringify(o));
        S = load(); applyTheme(); toast("기록을 불러왔어요"); log();
      } catch (err) { toast("이 앱의 기록 파일이 아니에요"); }
    };
    r.readAsText(f);
  };
  /* 두 번 눌러야 지워진다(실수 방지) */
  $("bkReset").onclick = () => {
    const b = $("bkReset");
    if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "한 번 더 누르면 모두 지워요"; setTimeout(() => { if ($("bkReset") === b) { delete b.dataset.armed; b.textContent = "기록 모두 지우기"; } }, 4000); return; }
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* 저장소 없음 */ }
    S = load(); applyTheme(); toast("기록을 지웠어요"); log();
  };
}
