/* dev/layout-check.js — 좁은 화면 배치 검사. 앱이 떠 있는 창 안에서 layoutCheck()를 부르면 문제 목록을 돌려준다.
   (1) 가로 넘침 (2) 글자가 제 상자 밖으로 나감 (3) 글자가 한두 자씩 세로로 꺾임
   (4) 서로 다른 글자 덩어리가 겹침 (5) 채점·재생·답변 버튼이 아래 탭 바에 가림 */
"use strict";
function layoutCheck() {
  const out = [];
  const main = document.querySelector("#main");
  const hidden = el => {
    for (let d = el.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) {
      if (!d.open) { const sm = d.querySelector(":scope>summary"); if (!(sm && sm.contains(el))) return true; }
    }
    return false;
  };
  const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W + 1) out.push(`가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
  const boxOf = el => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflow !== "visible" && s.overflow !== "") return null;
      if (parseFloat(s.borderTopWidth) > 0 || (s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent")) return p;
    }
    return null;
  };
  const roots = [main, document.querySelector(".sheet-wrap:not([hidden]) .sheet")].filter(Boolean);
  const runs = [];
  for (const root of roots) {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    let n;
    while ((n = tw.nextNode())) {
      const t = n.textContent.trim();
      if (!t) continue;
      const el = n.parentElement, cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || hidden(el)) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      const rs = [...rg.getClientRects()].filter(r => r.width > 0);
      if (!rs.length) continue;
      let floating = false;
      for (let f = el; f && f !== document.body; f = f.parentElement) { const ps = getComputedStyle(f).position; if ((ps === "fixed" || ps === "sticky") && !f.classList.contains("sheet")) { floating = true; break; } }
      if (!floating) rs.forEach(r => { if (r.width > 2 && r.height > 2) runs.push({ r, el, t }); });
      if (seen.has(el)) continue;
      seen.add(el);
      if (cs.overflow !== "visible" || cs.textOverflow === "ellipsis") continue;
      const b = boxOf(el);
      if (b) {
        const R = b.getBoundingClientRect();
        for (const r of rs) if (r.right > R.right + 2 || r.bottom > R.bottom + 2 || r.left < R.left - 2) { out.push(`상자 밖: "${t.slice(0, 24)}" (${el.className || el.tagName})`); break; }
      }
      const lines = new Set(rs.map(r => Math.round(r.top)));
      if (t.replace(/\s/g, "").length >= 4 && lines.size >= 3 && rs.every(r => r.width < 34)) out.push(`세로로 꺾임: "${t.slice(0, 24)}" (${el.className || el.tagName})`);
    }
  }
  runs.sort((a, b) => a.r.top - b.r.top);
  for (let i = 0; i < runs.length; i++) {
    for (let j = i + 1; j < runs.length && runs[j].r.top < runs[i].r.bottom; j++) {
      const A = runs[i], B = runs[j];
      if (A.el === B.el || A.el.contains(B.el) || B.el.contains(A.el)) continue;
      if (roots.length > 1 && roots[1].contains(A.el) !== roots[1].contains(B.el)) continue; // 시트는 화면 위에 덮이는 것이 정상
      const ox = Math.min(A.r.right, B.r.right) - Math.max(A.r.left, B.r.left);
      const oy = Math.min(A.r.bottom, B.r.bottom) - Math.max(A.r.top, B.r.top);
      if (ox > 3 && oy > 4) out.push(`글자 겹침: "${A.t.slice(0, 14)}" ↔ "${B.t.slice(0, 14)}"`);
    }
  }
  const tb = document.querySelector(".tabs");
  if (tb && getComputedStyle(tb).position === "fixed") {
    const T = tb.getBoundingClientRect();
    for (const b of document.querySelectorAll("#main .acts.two .btn, #main .ctrl .btn, #main .ivgo .btn")) {
      const r = b.getBoundingClientRect();
      if (!r.width || r.top >= innerHeight) continue;
      if (r.bottom > T.top + 1) out.push(`탭 바에 가림: "${b.textContent.trim().slice(0, 10)}"`);
    }
  }
  return [...new Set(out)];
}
