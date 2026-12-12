/* study.js — 채점 학습: 빈칸을 떠올리고 → 답 확인 → 모른다 / 안다. */
"use strict";

/* 같은 주제의 다른 카드 두 장을 곁에 보여 줘 맥락을 잡게 한다 */
function contextHTML(c) {
  const sib = cardsOf(c.deck, c.topic).filter(x => x.id !== c.id);
  if (!sib.length) return "";
  const near = sib.sort((a, b) => Math.abs(a.i - c.i) - Math.abs(b.i - c.i)).slice(0, 2);
  return `<div class="ctx"><b>같은 주제 · ${esc(c.topic)}</b>${near.map(x => `<p>${cardLine(x)}</p>`).join("")}</div>`;
}

function study() {
  const m = $("main");
  if (!sess) {
    const p = planToday();
    m.innerHTML = `<div class="card done"><h2>학습을 시작해요</h2>
      <p class="muted">오늘 복습 ${p.due.length}장, 새 카드 ${p.fresh.length}장이 기다려요.</p>
      <div class="acts"><button class="btn primary" id="s1">오늘 학습 시작</button></div></div>`;
    $("s1").onclick = () => startSession();
    return;
  }
  if (sess.i >= sess.q.length) {
    const miss = sess.q.filter(id => S.c[id] && S.c[id].miss).length;
    const mins = Math.max(1, Math.round((Date.now() - sess.t0) / MINUTE));
    m.innerHTML = `<div class="bar"><i style="width:100%"></i></div>
      <div class="card done"><h2>${sess.total ? "한 묶음 끝" : "지금 볼 카드가 없어요"}</h2>
      <p class="muted">${sess.total ? `안다 ${sess.ok} · 모른다 ${sess.bad}${miss ? ` · 모른다고 한 ${miss}장은 곧 다시 나와요` : ""} · ${mins}분` : "다른 주제나 회독을 골라 보세요."}</p>
      <div class="acts">
        <button class="btn primary" id="again">${miss ? "모른다고 한 카드만 다시" : "회독 화면으로"}</button>
        <button class="btn" id="toIv">문제로 말해 보기</button>
        <button class="btn" id="toHome">오늘로</button>
      </div></div>`;
    const missIds = [...new Set(sess.q.filter(id => S.c[id] && S.c[id].miss))];
    $("again").onclick = () => { if (missIds.length) startSession({ ids: missIds, all: true }, true); else go("lib"); };
    $("toIv").onclick = () => { iv = null; go("iv"); };
    $("toHome").onclick = () => go("home");
    return;
  }
  const id = sess.q[sess.i], c = BY[id], s = S.c[id], sh = sess.shown;
  const lab = !s ? ["new", "새 카드"] : s.miss ? ["lap", "다시 보기"] : ["rev", `복습 · ${ivlText(s.ivl)} 간격`];
  const q = parts(c.q).map(p => {
    if (p[0] !== "{") return esc(p);
    const a = p.slice(1, -1);
    if (sess.hint && !sh) return `<button class="blank hintb" data-a="${esc(a)}" aria-label="빈칸 열기">${esc(chosung(a))}</button>`;
    return `<button class="blank${sh ? " on" : ""}" aria-label="빈칸 열기">${esc(a)}</button>`;
  }).join("");
  const gk = sess.hinted ? 2 : 3;
  m.innerHTML = `<div class="bar"><i style="width:${sess.i / Math.max(1, sess.q.length) * 100}%"></i></div>
    <div class="meta"><span>${sess.i + 1} / ${sess.q.length}${sess.cram ? " · 모아 보기" : ""}</span><span>안다 ${sess.ok} · 모른다 ${sess.bad} · <button class="lnk" id="toAuto">▶ 자동으로</button></span></div>
    <article class="card">
      <p class="crumbs">${esc(DECKS[c.deck].name)} › ${esc(c.topic)}<span class="st-txt ${lab[0]}">${lab[1]}</span></p>
      <p class="tagline"><span>키워드 · ${c.stage}회독</span>${flagTag(c.flag)}</p>
      <p class="q">${q}</p>
      ${sh && c.note ? `<p class="hint">${esc(c.note)}</p>` : ""}
      ${sh ? contextHTML(c) : ""}
      <div class="tools">
        ${!sh && !sess.hint ? `<button class="link" id="hintb">힌트: 첫 글자·초성</button>` : ""}
        <button class="star" id="star" aria-pressed="${!!S.star[id]}" aria-label="별표">★</button>
        <span class="src">${esc(srcLabel(c.src))}</span>
      </div>
    </article>
    <div class="acts two">${sh
      ? `<button class="btn g1" data-g="1">모른다<small>${ivlText(nextIvl(id, 1))} 뒤 다시 · 1</small></button>
         <button class="btn g3" data-g="${gk}">안다<small>${ivlText(nextIvl(id, gk))} 뒤 · 2</small></button>`
      : `<button class="btn primary wide" id="rv">답 확인 <small>Space</small></button>`}</div>
    <div class="tools center"><button class="link" id="skip">건너뛰기</button><button class="link" id="end">그만하기</button></div>`;
  $("toAuto").onclick = () => startAuto(sess.q.slice(sess.i), "이어서 자동 재생");
  if ($("hintb")) $("hintb").onclick = () => { sess.hint = true; sess.hinted = true; haptic(6); study(); };
  m.querySelectorAll(".blank").forEach(b => { b.onclick = () => {
    if (b.dataset.a) { b.textContent = b.dataset.a; b.classList.remove("hintb"); }
    b.classList.add("on"); haptic(6);
    if (![...m.querySelectorAll(".blank")].some(x => !x.classList.contains("on"))) reveal();
  }; });
  if ($("rv")) $("rv").onclick = reveal;
  m.querySelectorAll("[data-g]").forEach(b => { b.onclick = () => doGrade(+b.dataset.g); });
  $("star").onclick = () => {
    if (S.star[id]) delete S.star[id]; else S.star[id] = 1;
    save(); $("star").setAttribute("aria-pressed", !!S.star[id]);
  };
  $("skip").onclick = () => { sess.hint = false; sess.hinted = false; sess.i++; sess.shown = false; study(); };
  $("end").onclick = () => { sess.q = sess.q.slice(0, sess.i); study(); };
}

function reveal() { if (!sess || sess.shown) return; sess.shown = true; haptic(8); study(); }

/* 모른다고 한 카드는 4장 뒤에 한 번 더 나온다 */
function doGrade(g) {
  const id = sess.q[sess.i];
  haptic(g === 1 ? [14, 40, 14] : 10);
  grade(id, g);
  if (g === 1) { sess.bad++; sess.q.splice(Math.min(sess.q.length, sess.i + 4), 0, id); } else sess.ok++;
  sess.hint = false; sess.hinted = false; sess.i++; sess.shown = false;
  study();
}
