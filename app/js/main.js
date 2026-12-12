/* main.js — 시작: 키보드, 탭, 화면 모드, 데이터 불러오기. */
"use strict";

document.addEventListener("keydown", e => {
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName);
  if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key === "k")) { e.preventDefault(); searchSheet(); return; }
  if (typing) return;
  if (view === "auto" && ap && !ap.ended) {
    if (e.key === " ") { e.preventDefault(); apToggle(); }
    else if (e.key === "ArrowRight") apJump(1);
    else if (e.key === "ArrowLeft") apJump(-1);
    else if (e.key === "m" || e.key === "M") $("apMiss").click();
    return;
  }
  if (view !== "study" || !sess || sess.i >= sess.q.length) return;
  if (!sess.shown && (e.key === " " || e.key === "Enter")) { e.preventDefault(); reveal(); }
  else if (sess.shown && (e.key === "1" || e.key === "2")) doGrade(e.key === "1" ? 1 : (sess.hinted ? 2 : 3));
});
$("gsearch").onclick = () => searchSheet();
$("tabs").onclick = e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.v === "iv") iv = iv && view === "iv" ? iv : null;
  go(b.dataset.v);
};

function applyTheme() {
  const t = S.set.theme || "auto";
  if (t === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  /* 색: 파랑(기본)·초록·코랄. 주소에 ?color= 를 붙이면 저장하지 않고 그 색으로만 보여 준다(미리보기용) */
  const q = new URLSearchParams(location.search).get("color");
  document.documentElement.dataset.color = COLORS.some(c => c[0] === q) ? q : (S.set.color || "blue");
}
S = load();
applyTheme();

/* 고친 내용이 휴대폰에 바로 보이게, 파일 주소에 판 번호를 붙인다. index.html의 ?v= 값과 같이 올린다. */
const APP_VER = "1.5.1";
const getJSON = u => fetch(u + "?v=" + APP_VER).then(r => { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); });
Promise.all(["cards", "understand", "questions", "notes"].map(n => getJSON("data/" + n + ".json"))).then(([cards, und, qs, notesData]) => {
  CARDS = cards.map((c, i) => Object.assign({ i }, c));
  CARDS.forEach(c => { BY[c.id] = c; });
  UND = und.map((c, i) => Object.assign({ i, und: true }, c));
  UND.forEach(c => { UBY[c.id] = c; });
  QS = qs; QS.forEach(q => { QBY[q.id] = q; });
  /* 문항도 인풋으로 쓸 수 있게: 가린 동안 문항, 보여 줄 때 키워드와 답변 뼈대(시책 카드 문제는 답변 예시) */
  QS.forEach(q => {
    const fr = q.frames[q.frames.length - 1];
    QPLAY[q.id] = { id: q.id, qitem: true, topic: q.group, label: q.label, stage: q.stage, q: q.prompt, kw: q.kw, lines: fr ? fr.lines : [q.model], flag: q.group === "기출·책 해설" ? "책 해설" : "자체 제작", note: "" };
  });
  notesData.forEach(n => { NOTES[n.deck + "|" + n.topic] = n; (TOPICS[n.deck] = TOPICS[n.deck] || []).push(n.topic); });
  /* 지금은 없는 카드의 옛 기록은 지운다 */
  Object.keys(S.c).forEach(id => { if (!BY[id]) delete S.c[id]; });
  go("home");
}).catch(() => {
  $("main").innerHTML = `<p class="muted">카드를 불러오지 못했어요. 새로고침해 주세요.</p>`;
});
