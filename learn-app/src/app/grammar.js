/* Bước 2 · Grammar & Patterns — bố cục 3 cột: cấu trúc trong ngày | kiến thức (tab) | bài tập (gợi ý, chấm, luyện thêm, kết quả). */
(function () {
  const E = window.EFPD;
  const { h, icon, toast, speakBtn, vi } = E.ui;
  const S = () => E.store.state;
  const MAX = 200;
  const VERDICT = { correct: ["Chính xác", "check", "#1f7a4d"], partial: ["Đúng một phần", "half", "#b45309"], wrong: ["Chưa đúng", "x", "#b4372a"] };
  const CRIT_LABEL = { structure: "Đúng cấu trúc", meaning: "Đúng ý nghĩa", grammar: "Ngữ pháp", vocab: "Từ vựng", natural: "Tự nhiên" };

  const gState = (gid) => { const g = ((S().grammar ||= {})[gid] ||= {}); g.answers ||= {}; g.drafts ||= {}; g.hints ||= {}; g.extra ||= []; return g; };

  /** Bài tập của một cấu trúc: practice riêng (schema v2) → nếu chưa có thì dùng câu dịch của buổi học. Cộng thêm câu luyện thêm. */
  function itemsOf(l, g) {
    const base = g.practice?.length
      ? g.practice.map((p) => ({ id: p.id, level: p.level || "", vi: p.vi, answers: p.answers, hintWords: p.hintWords || [], hintStructure: p.hintStructure || g.formula || g.pattern }))
      : (l.translation || []).map((t) => ({ id: t.id, level: "", vi: t.vi, answers: [t.basic, t.advanced].filter(Boolean), hintWords: t.keys || [], hintStructure: g.formula || g.pattern }));
    return [...base, ...gState(g.id).extra];
  }
  const attempted = (gs, it) => !!gs.answers[it.id];

  E.grammarStep = function (l, ctx) {
    const pats = l.grammar || [];
    if (!pats.length) return null;
    let gi = Math.max(0, pats.findIndex((g) => { const gs = gState(g.id); return !itemsOf(l, g).every((it) => attempted(gs, it)); }));
    let tab = "theory"; let qi = null; let panel = "practice"; // practice | extra | result
    const root = h("section", { class: "step-body", style: { gap: "24px" } });

    function paint() {
      const g = pats[gi]; const gs = gState(g.id); const items = itemsOf(l, g);
      if (qi == null) { qi = items.findIndex((it) => !attempted(gs, it)); if (qi < 0) { qi = 0; if (items.length && panel === "practice") panel = "result"; } }
      qi = Math.min(qi, Math.max(0, items.length - 1));
      const doneN = items.filter((it) => attempted(gs, it)).length;
      const stepDone = !!S().lessons[l.id]?.steps?.grammar;
      root.replaceChildren(
        h("div", { class: "gt-grid" },
          left(),
          h("div", { class: "gt-col" }, center(g)),
          h("div", { class: "gt-col" }, panel === "extra" ? extraPanel(g, items) : panel === "result" ? resultPanel(g, gs, items) : practice(g, gs, items, doneN))),
        h("footer", { class: "lesson-foot" },
          h("p", null, stepDone ? "Đã qua màn này. Các cấu trúc đã có trong lịch ôn." : `Qua màn để lưu tiến độ, đưa ${pats.length} cấu trúc vào lịch ôn và sang ${ctx.nextLabel || "bước tiếp"}.`),
          h("button", { class: "btn btn-primary btn-lg", type: "button", onclick: () => {
            if (!stepDone) { E.store.setStep(l, "grammar", true); pats.forEach((x) => E.srs.add(x.id, "pattern")); toast("Đã lưu tiến độ và thêm cấu trúc vào lịch ôn."); }
            ctx.goNext();
          } }, stepDone ? `Sang ${ctx.nextLabel || "bước tiếp"}` : `Qua màn · ${ctx.nextLabel || "Tiếp"}`, icon("arrow", 18))));
    }

    /* ── Cột trái ── */
    function left() {
      const doneP = pats.filter((p) => { const s = gState(p.id); const its = itemsOf(l, p); return its.length && its.every((it) => attempted(s, it)); }).length;
      return h("aside", { class: "card gt-left", "aria-label": "Cấu trúc ngữ pháp trong ngày" },
        h("span", { class: "eyebrow" }, `Week ${l.week}`),
        h("strong", { class: "h", style: { fontSize: "20px", lineHeight: "26px" } }, `Day ${l.day}: ${l.title.en}`),
        h("div", { class: "prog-row" }, E.ui.progressBar(doneP, pats.length, "Số cấu trúc đã luyện xong"), h("span", { class: "small strong" }, `${doneP} / ${pats.length} cấu trúc`)),
        h("div", { class: "row nowrap", style: { gap: "10px", padding: "4px 2px" } }, h("span", { class: "icon-btn sm", style: { background: "#ffe59a", boxShadow: "none" }, "aria-hidden": "true" }, icon("bulb", 16)),
          h("span", { class: "stack", style: { gap: 0 } }, h("strong", null, "Grammar structures"), h("span", { class: "small faint strong" }, `${pats.length} cấu trúc ngữ pháp`))),
        h("div", { class: "stack subs", style: { gap: "2px" } }, pats.map((p, i) => {
          const s = gState(p.id); const its = itemsOf(l, p); const n = its.filter((it) => attempted(s, it)).length; const all = its.length && n === its.length;
          return h("button", { type: "button", class: "sub", "aria-current": i === gi ? "true" : null, onclick: () => { gi = i; qi = null; panel = "practice"; tab = "theory"; paint(); } },
            h("span", { class: "dot " + (all ? "done" : i === gi ? "cur" : "") }, all ? icon("check", 12) : null),
            h("span", { style: { minWidth: 0 } }, `${String(i + 1).padStart(2, "0")}. ${p.pattern}`),
            !all && n ? h("span", { class: "small faint", style: { marginLeft: "auto" } }, `${n}/${its.length}`) : null);
        })),
        h("span", { class: "small faint strong", style: { padding: "0 4px" } }, "Chọn cấu trúc bất kỳ — không khoá bài sau."));
    }

    /* ── Cột giữa ── */
    function center(g) {
      const tabs = [["theory", "Lý thuyết", "book"], ["ex", "Ví dụ", "play"], ["mis", "Lỗi thường gặp", "alert"]];
      return h("section", { class: "card gt-mid", "aria-label": "Cấu trúc đang học" },
        h("div", { class: "gt-head" },
          h("span", { class: "eyebrow" }, String(gi + 1).padStart(2, "0")),
          h("h2", { class: "en" }, g.pattern),
          g.summaryVi ? h("p", { class: "muted strong small", style: { margin: 0 } }, g.summaryVi) : null),
        h("div", { class: "gtabs", role: "tablist", "aria-label": "Kiến thức ngữ pháp" }, tabs.map(([k, lb, ic]) => h("button", { type: "button", role: "tab", class: "gtab", "aria-selected": String(k === tab), onclick: () => { tab = k; paint(); } }, icon(ic, 16), lb))),
        h("div", { class: "gt-div", "aria-hidden": "true" }),
        h("div", { class: "stack", role: "tabpanel", style: { gap: "24px" } }, tab === "theory" ? theory(g) : tab === "ex" ? examples(g) : mistakes(g)));
    }
    const blk = (n, title, ...body) => h("section", { class: "blk" }, h("div", { class: "blk-h" }, h("span", { class: "num" }, String(n)), h("strong", null, title)), ...body);
    function theory(g) {
      let n = 0;
      const out = [blk(++n, "Giải thích cấu trúc", h("div", { class: "formula en" }, g.formula || g.pattern),
        g.parts?.length ? h("table", { class: "ttable" }, h("thead", null, h("tr", null, h("th", { style: { width: "30%" } }, "Thành phần"), h("th", null, "Giải thích"))), h("tbody", null, g.parts.map((p) => h("tr", null, h("td", null, h("strong", { class: "en" }, p.part)), h("td", { class: "small" }, p.vi))))) : null,
        h("p", { lang: "vi", style: { margin: 0 } }, g.explainVi))];
      if (g.usage?.length) out.push(blk(++n, "Cách sử dụng", h("ul", { class: "dotlist" }, g.usage.map((u) => h("li", null, u)))));
      if (g.notes?.length) out.push(blk(++n, "Lưu ý", h("ul", { class: "dotlist" }, g.notes.map((u) => h("li", null, u)))));
      if (g.compare?.length) out.push(blk(++n, "Phân biệt cấu trúc dễ nhầm", h("table", { class: "ttable" }, h("thead", null, h("tr", null, h("th", null, "English"), h("th", null, "Tiếng Việt"))), h("tbody", null, g.compare.map((c) => h("tr", null, h("td", { class: "small en" }, c.en), h("td", { class: "small" }, c.vi)))))));
      out.push(blk(++n, "Đặt câu của chính bạn", h("label", { class: "field" }, h("span", null, "2 câu về bạn, dùng cấu trúc này (không chấm — đọc to 2 lần)"),
        h("textarea", { rows: 3, lang: "en", value: S().answers["own-" + g.id]?.text || "", oninput: (e) => { S().answers["own-" + g.id] = { text: e.target.value, correct: null, at: new Date().toISOString() }; E.store.save(); } }))));
      return out;
    }
    function examples(g) {
      return [h("div", { class: "row between" }, h("strong", { class: "h", style: { fontSize: "20px" } }, `${g.examples.length} ví dụ`), E.rateControl()),
        ...g.examples.map((x) => h("div", { class: "exline" }, speakBtn(x.en, { small: true, label: "Nghe ví dụ" }), h("div", { class: "t" }, h("span", { class: "en", lang: "en" }, x.en), h("span", { class: "small muted" }, vi(x.vi))), x.level ? h("span", { class: "tag lvl-" + x.level }, x.level) : null))];
    }
    function mistakes(g) {
      return [h("strong", { class: "h", style: { fontSize: "20px" } }, `${g.mistakes.length} lỗi thường gặp`),
        ...g.mistakes.map((m) => h("div", { class: "mis" },
          h("div", { class: "r" }, h("span", { class: "tag tag-peach", style: { flex: "none" } }, icon("x", 12), "Sai"), h("span", { class: "en" }, h("s", null, m.wrong))),
          h("div", { class: "r" }, h("span", { class: "tag tag-alt", style: { flex: "none" } }, icon("check", 12), "Đúng"), h("span", { class: "en" }, m.right), speakBtn(m.right, { small: true, label: "Nghe câu đúng" })),
          h("span", { class: "small", lang: "vi" }, h("strong", null, "Vì sao: "), m.whyVi)))];
    }

    /* ── Cột phải: bài tập ── */
    function practice(g, gs, items, doneN) {
      const head = h("div", { class: "practice-h" }, h("div", { class: "t" }, h("span", { class: "icon-btn", style: { background: "#ffe59a", boxShadow: "none" }, "aria-hidden": "true" }, icon("pencil", 18)), h("strong", null, "Bài tập thực hành")));
      if (!items.length) return h("section", { class: "card practice" }, head, E.ui.empty("Cấu trúc này chưa có bài tập", E.aiReady() ? "Bấm Luyện thêm để AI tạo câu luyện." : "Nội dung bài tập sẽ được bổ sung.", E.aiReady() ? h("button", { class: "btn btn-sky", type: "button", onclick: () => { panel = "extra"; paint(); } }, icon("sparkle", 16), "Luyện thêm") : null));
      if (!gs.startedAt) { gs.startedAt = new Date().toISOString(); E.store.save(); }
      const it = items[qi];
      return h("section", { class: "card practice", "aria-label": "Bài tập" }, head,
        h("div", { class: "prog-row" }, E.ui.progressBar(doneN, items.length, "Tiến độ bài tập"), h("span", { class: "small strong" }, `${doneN} / ${items.length} câu`)),
        qcard(g, gs, it, qi),
        h("div", { class: "qnav" },
          h("button", { type: "button", class: "btn", disabled: qi === 0, onclick: () => { qi--; paint(); } }, icon("back", 16), "Câu trước"),
          h("strong", null, `${qi + 1} / ${items.length}`),
          qi < items.length - 1 ? h("button", { type: "button", class: "btn btn-primary", onclick: () => { qi++; paint(); } }, "Câu tiếp theo", icon("arrow", 16))
            : h("button", { type: "button", class: "btn btn-primary", disabled: doneN < items.length, title: doneN < items.length ? "Làm hết các câu để xem kết quả" : null, onclick: () => { gs.finishedAt ||= new Date().toISOString(); E.store.save(); panel = "result"; paint(); } }, "Xem kết quả", icon("arrow", 16))),
        h("div", { class: "more" }, h("span", { class: "small faint strong" }, "Không giới hạn số lượt luyện"), h("button", { type: "button", class: "btn btn-sm btn-sky", onclick: () => { panel = "extra"; paint(); } }, icon("sparkle", 14), "Luyện thêm bài tập")));
    }

    function qcard(g, gs, it, i) {
      const att = gs.answers[it.id];
      let val = gs.drafts[it.id] ?? att?.text ?? "";
      const cnt = h("span", { class: "small cnt" });
      const paintCnt = () => (cnt.textContent = `${val.length} / ${MAX} · đã lưu tự động`);
      const askId = `gq-ask-${it.id}`;
      const ta = h("textarea", { class: "inp", rows: 3, lang: "en", maxlength: MAX, spellcheck: "false", value: val, placeholder: "Viết câu tiếng Anh của bạn…", "aria-labelledby": askId, oninput: (e) => { val = e.target.value; gs.drafts[it.id] = val; paintCnt(); E.store.save(); } });
      paintCnt();
      const hintArea = h("div", { class: "stack", style: { gap: "12px" } });
      const open = { words: false, struct: false };
      const fbArea = h("div");
      const toggleHint = (k) => { open[k] = !open[k]; if (open[k]) { gs.hints[it.id] = (gs.hints[it.id] || 0) + 1; E.store.save(); } paintHints(); };
      const hbtn = (k, lb, ic) => h("button", { type: "button", class: "btn btn-sm", "aria-expanded": String(open[k]), onclick: () => toggleHint(k) }, icon(ic, 14), lb);
      function paintHints() {
        const box = (title, ic, body, k) => h("div", { class: "hintbox" }, h("div", { class: "hh" }, h("span", { class: "row nowrap", style: { gap: "6px" } }, icon(ic, 14), title), h("button", { type: "button", class: "btn btn-ghost btn-sm", style: { minHeight: "28px" }, onclick: () => { open[k] = false; paintHints(); } }, "Ẩn")), body);
        hintArea.replaceChildren(...[
          open.words ? box("Gợi ý từ vựng", "bulb", [h("div", { class: "chips" }, (it.hintWords.length ? it.hintWords : ["(chưa có gợi ý từ)"]).map((w) => h("span", { class: "chip en" }, w))), h("span", { class: "small faint strong" }, "Chỉ gợi ý từ, không phải đáp án hoàn chỉnh.")], "words") : null,
          open.struct ? box("Gợi ý cấu trúc", "book", h("strong", { class: "en" }, it.hintStructure), "struct") : null,
          gs.hints[it.id] ? h("span", { class: "small faint strong" }, `Đã dùng ${gs.hints[it.id]} gợi ý cho câu này · vẫn tính điểm`) : null].filter(Boolean));
        btns.replaceChildren(hbtn("words", "Gợi ý từ vựng", "bulb"), hbtn("struct", "Gợi ý cấu trúc", "book"));
      }
      const checkBtn = h("button", { type: "button", class: "btn btn-mint", onclick: () => check() }, "Kiểm tra");
      const btns = h("div", { class: "qhints" });
      async function check() {
        const text = val.trim(); if (!text) { toast("Hãy viết câu trả lời trước nhé.", "error"); ta.focus(); return; }
        // Chấm tại chỗ: trùng một đáp án tham khảo (bỏ qua hoa/thường, dấu câu) → Đúng ngay, không cần gọi AI.
        if (it.answers.some((ans) => E.text.sameText(text, ans))) {
          gs.answers[it.id] = { text, verdict: "correct", score: 100, by: "match", at: new Date().toISOString() };
          delete gs.drafts[it.id]; E.store.activity(); paint(); return;
        }
        if (E.aiReady()) {
          checkBtn.disabled = true; fbArea.replaceChildren(h("p", { class: "small assess-loading", role: "status" }, `${E.aiName()} đang chấm…`));
          try {
            const r = await E.ai("grade", { pattern: g.pattern, explainVi: g.explainVi, promptVi: it.vi, reference: it.answers.slice(0, 4), answer: text });
            gs.answers[it.id] = { text, verdict: r.verdict, score: r.score, by: "ai", provider: r.provider, feedback: { criteria: r.criteria, corrected: r.corrected, explanationVi: r.explanationVi, alsoAccepted: r.alsoAccepted, mistakeTag: r.mistakeTag }, at: new Date().toISOString() };
            delete gs.drafts[it.id]; E.store.activity(); paint(); return;
          } catch (e) { checkBtn.disabled = false; fbArea.replaceChildren(selfCheck(text, e.message)); return; }
        }
        fbArea.replaceChildren(selfCheck(text));
      }
      /** aiError: có khi AI đã bật nhưng lần chấm này lỗi (proxy quá tải…) → nói rõ và cho thử lại. */
      function selfCheck(text, aiError) {
        const keys = it.hintWords || [];
        const mark = (verdict) => { gs.answers[it.id] = { text, verdict, by: "self", at: new Date().toISOString() }; delete gs.drafts[it.id]; E.store.activity(); paint(); };
        return h("div", { class: "fb" },
          h("div", { class: "fb-h" }, h("strong", null, "Tự đánh giá"), h("span", { class: "small faint strong" }, aiError ? "AI tạm lỗi — so với đáp án tham khảo" : !E.backend.ok ? "Mở trong Shadowly để được AI chấm" : E.aiReady() ? "So với đáp án tham khảo" : "AI chưa bật — so với đáp án tham khảo")),
          aiError ? h("div", { class: "callout callout-error row between", role: "alert", style: { display: "flex", gap: "12px" } },
            h("span", { class: "small strong", style: { flex: "1 1 220px" } }, `Chưa chấm được bằng AI: ${aiError}`),
            h("button", { type: "button", class: "btn btn-sm", onclick: () => check() }, icon("sparkle", 14), "Thử chấm lại bằng AI")) : null,
          h("span", { class: "lab" }, "So với đáp án tham khảo"), E.ui.diffView(text, it.answers[0]),
          h("div", { class: "stack", style: { gap: "8px" } }, it.answers.map((a, k) => h("div", { class: "corr" }, speakBtn(a, { small: true, label: "Nghe đáp án" }), h("span", { class: "tag " + (k ? "tag-alt" : "") }, k ? "Advanced" : "Basic"), h("span", { class: "en" }, a)))),
          keys.length ? h("div", { class: "keys" }, h("span", { class: "lab" }, "Cấu trúc nên có:"), keys.map((k) => { const hit = E.text.hasKey(text, k); return h("span", { class: "chip " + (hit ? "chip-ok" : "chip-miss") }, hit ? "✓ " : "○ ", k); })) : null,
          h("span", { class: "lab" }, "Câu của bạn thế nào?"),
          h("div", { class: "row" }, h("button", { type: "button", class: "btn btn-sm btn-mint", onclick: () => mark("correct") }, icon("check", 14), "Đúng"), h("button", { type: "button", class: "btn btn-sm btn-primary", onclick: () => mark("partial") }, icon("half", 14), "Đúng một phần"), h("button", { type: "button", class: "btn btn-sm btn-peach", onclick: () => mark("wrong") }, icon("x", 14), "Chưa đúng")));
      }
      const feedback = (a) => {
        const [lb, ic, col] = VERDICT[a.verdict] || VERDICT.partial;
        const vIcon = icon(ic, 20); vIcon.style.color = col;
        const f = a.feedback || {};
        return h("div", { class: "fb " + a.verdict },
          h("div", { class: "fb-h" }, h("strong", null, vIcon, a.by === "ai" || a.by === "match" ? `${lb} · ${a.score}/100` : lb), h("span", { class: "small faint strong row nowrap", style: { gap: "4px" } }, a.by === "ai" ? [icon("sparkle", 14), `Chấm bởi ${E.aiName(a.provider)}`] : a.by === "match" ? "Khớp đáp án tham khảo" : "Tự đánh giá")),
          h("div", { class: "stack", style: { gap: "4px" } }, h("span", { class: "lab" }, "Câu của bạn"), h("span", { class: "en strong" }, a.text)),
          a.by === "ai" && f.corrected ? h("div", { class: "stack", style: { gap: "4px" } }, h("span", { class: "lab" }, "Câu đã sửa"), h("div", { class: "corr" }, speakBtn(f.corrected, { small: true, label: "Nghe câu đúng" }), h("span", { class: "en" }, E.ui.diffView(a.text, f.corrected)))) : null,
          a.by === "self" ? h("div", { class: "stack", style: { gap: "4px" } }, h("span", { class: "lab" }, "Đáp án tham khảo"), h("div", { class: "corr" }, speakBtn(it.answers[0], { small: true }), h("span", { class: "en" }, it.answers[0]))) : null,
          a.by === "ai" && f.criteria ? h("div", { class: "stack", style: { gap: "6px" } }, h("span", { class: "lab" }, "Giải thích"),
            f.criteria.map((c) => { const ok = c.score >= c.max * 0.8; const ci = icon(ok ? "check" : "half", 16); ci.style.color = ok ? "#1f7a4d" : "#b45309"; ci.style.flex = "none"; return h("div", { class: "crit-row" }, ci, h("span", null, h("b", null, CRIT_LABEL[c.key] + ": "), c.noteVi), h("strong", null, `${c.score}/${c.max}`)); })) : null,
          f.explanationVi ? h("p", { class: "small", style: { margin: 0 } }, f.explanationVi) : null,
          h("div", { class: "stack", style: { gap: "4px" } }, h("span", { class: "lab" }, "Công thức cần nhớ"), h("span", { class: "hl en", style: { alignSelf: "flex-start" } }, g.formula || g.pattern)),
          f.alsoAccepted ? h("span", { class: "small" }, h("strong", null, "Cũng được chấp nhận: "), h("span", { class: "en" }, f.alsoAccepted)) : null,
          h("div", { class: "row" },
            h("button", { type: "button", class: "btn btn-sm", onclick: () => { delete gs.answers[it.id]; gs.drafts[it.id] = a.text; gs.finishedAt = null; E.store.save(); paint(); } }, icon("repeat", 14), "Làm lại"),
            a.verdict !== "correct" ? h("button", { type: "button", class: "btn btn-sm", onclick: () => E.openMistakeForm({ original: a.text, corrected: f.corrected || it.answers[0], explainVi: f.explanationVi || "", source: `${l.id}:grammar:${it.id}` }) }, icon("save", 14), "Lưu lỗi sai") : null,
            h("button", { type: "button", class: "btn btn-sm btn-peach", onclick: () => E.readAloud("Đọc to câu đúng", f.corrected || it.answers[0], `${l.id}:g:${it.id}`) }, icon("mic", 14), "Đọc to câu đúng")));
      };
      const lvl = it.level ? ` · ${it.level}` : "";
      const card = h("div", { class: "qcard" },
        h("div", { class: "qtop" }, h("span", { class: "chip", style: { background: "#dcecff" } }, `Câu ${i + 1}${lvl}`, it.extra ? " · luyện thêm" : ""), att ? null : btns),
        h("div", { class: "stack", style: { gap: "4px" } }, h("span", { id: askId, class: "small faint strong" }, "Hãy dịch câu này ra tiếng Anh"), h("p", { class: "q", lang: "vi" }, it.vi)));
      if (att) { card.append(feedback(att)); return card; }
      card.append(ta, h("div", { class: "qfoot" }, cnt, checkBtn), hintArea, fbArea);
      paintHints();
      return card;
    }

    /* ── Luyện thêm ── */
    function extraPanel(g, items) {
      const cfg = { count: 5, level: "Mixed", scope: "current" };
      const grp = (title, key, opts) => h("fieldset", null, h("legend", { class: "small strong" }, title), h("div", { class: "chips" }, opts.map(([v, lb]) => h("button", { type: "button", class: "chip", "aria-pressed": String(cfg[key] === v), onclick: (e) => { cfg[key] = v; e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); } }, lb))));
      const myMistakes = Object.values(gState(g.id).answers).map((a) => a.feedback?.mistakeTag).filter(Boolean);
      const bank = () => E.lessons.filter((x) => x.id !== l.id).flatMap((x) => x.translation || []).filter((t) => !Object.values(S().grammar || {}).some((s) => s.answers?.[t.id]) && !items.some((it) => it.id === t.id));
      const start = h("button", { type: "button", class: "btn btn-primary" }, "Bắt đầu", icon("arrow", 16));
      start.onclick = async () => {
        const gs = gState(g.id);
        if (E.aiReady()) {
          start.disabled = true; start.textContent = `${E.aiName()} đang tạo câu…`;
          try {
            const scopeMistakes = cfg.scope === "mistakes" ? myMistakes : [];
            const pattern = cfg.scope === "learned" ? pats.slice(0, gi + 1).map((p) => p.pattern).join(" | ") : g.pattern;
            const res = await E.ai("generate", { pattern, explainVi: g.explainVi, profile: E.profileBrief(), level: cfg.level, count: cfg.count, avoid: items.map((it) => it.vi).slice(-60), focusMistakes: scopeMistakes.slice(0, 10) });
            const add = res.items.map((x) => ({ id: `x-${g.id}-${E.util.uid()}`, level: x.level, vi: x.vi, answers: x.answers.slice(0, 3), hintWords: x.hintWords, hintStructure: x.hintStructure, extra: true }));
            gs.extra.push(...add); gs.finishedAt = null; E.store.save();
            toast(`Đã thêm ${add.length} câu luyện thêm.`); qi = items.length; panel = "practice"; paint(); return;
          } catch (e) { toast("AI chưa tạo được câu: " + e.message, "error"); start.disabled = false; start.replaceChildren("Bắt đầu", icon("arrow", 16)); return; }
        }
        const pick = bank().slice(0, cfg.count);
        if (!pick.length) { toast("Ngân hàng câu đã hết câu mới. Mở app trong Shadowly để AI tạo thêm.", "error"); return; }
        gs.extra.push(...pick.map((t) => ({ id: t.id, level: "", vi: t.vi, answers: [t.basic, t.advanced].filter(Boolean), hintWords: t.keys || [], hintStructure: g.formula || g.pattern, extra: true })));
        gs.finishedAt = null; E.store.save(); qi = items.length; panel = "practice"; paint();
      };
      const left = bank().length;
      return h("section", { class: "card stack cfg", style: { gap: "20px" }, "aria-label": "Luyện thêm bài tập" },
        h("div", { class: "row between" }, h("strong", { class: "h row nowrap", style: { fontSize: "22px", gap: "10px" } }, icon("sparkle", 20), "Luyện thêm bài tập"), h("button", { type: "button", class: "icon-btn", "aria-label": "Đóng, quay lại bài tập", onclick: () => { panel = "practice"; paint(); } }, icon("x", 18))),
        grp("Số lượng câu", "count", [[5, "5"], [10, "10"]]),
        E.aiReady() ? grp("Độ khó", "level", [["Basic", "Basic"], ["Intermediate", "Intermediate"], ["Advanced", "Advanced"], ["Mixed", "Mixed"]]) : null,
        E.aiReady() ? grp("Phạm vi", "scope", [["current", "Cấu trúc hiện tại"], ["learned", "Các cấu trúc đã học"], ...(myMistakes.length ? [["mistakes", "Theo lỗi sai của tôi"]] : [])]) : null,
        h("div", { class: "callout", style: { background: "#e3f8ec", display: "block" } }, h("span", { class: "small" }, h("strong", null, "Nguồn câu hỏi: "), E.aiReady() ? `${E.aiName()} tạo câu mới theo lựa chọn, tránh lặp câu đã làm.` : `Ngân hàng câu dịch của các buổi khác (còn ${left} câu mới). Mở app trong Shadowly để AI tạo câu theo cấu trúc này.`)),
        h("div", { class: "row end" }, start));
    }

    /* ── Kết quả ── */
    function resultPanel(g, gs, items) {
      const atts = items.map((it) => gs.answers[it.id]).filter(Boolean);
      const cnt = (v) => atts.filter((a) => a.verdict === v).length;
      const ai = atts.filter((a) => a.by === "ai");
      const scored = atts.filter((a) => a.by === "ai" || a.by === "match"); // "match" = khớp đáp án, 100 điểm
      const avg = scored.length ? Math.round(scored.reduce((s, a) => s + a.score, 0) / scored.length) : null;
      const hints = items.reduce((s, it) => s + (gs.hints[it.id] || 0), 0);
      const secs = gs.startedAt && gs.finishedAt ? Math.max(0, Math.round((new Date(gs.finishedAt) - new Date(gs.startedAt)) / 1000)) : null;
      const rub = Object.keys(CRIT_LABEL).map((k) => { const xs = ai.map((a) => a.feedback?.criteria?.find((c) => c.key === k)).filter(Boolean); return xs.length ? [k, xs.reduce((s, c) => s + c.score, 0) / xs.length, xs[0].max] : null; }).filter(Boolean);
      const tags = {}; ai.forEach((a) => { const t = a.feedback?.mistakeTag; if (t) tags[t] = (tags[t] || 0) + 1; });
      const tagList = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const ic = (n, c) => { const s = icon(n, 16); s.style.color = c; return s; };
      const nextP = pats[gi + 1];
      return h("section", { class: "card practice", "aria-label": "Kết quả" },
        h("div", { class: "practice-h" }, h("strong", { class: "h", style: { fontSize: "22px" } }, `Hoàn thành ${atts.length} / ${items.length} câu`), ai.length ? h("span", { class: "small faint strong row nowrap", style: { gap: "4px" } }, icon("sparkle", 14), `Chấm bởi ${E.aiName(ai[0].provider)}`) : h("span", { class: "small faint strong" }, "Tự đánh giá")),
        h("div", { class: "result-big" },
          avg != null ? h("div", { class: "sc" }, h("strong", null, String(avg)), h("span", { class: "h" }, "/ 100")) : null,
          h("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "6px 16px", flex: 1 } },
            h("span", { class: "small row nowrap", style: { gap: "6px" } }, ic("check", "#1f7a4d"), h("strong", null, cnt("correct")), "đúng"),
            h("span", { class: "small row nowrap", style: { gap: "6px" } }, ic("half", "#b45309"), h("strong", null, cnt("partial")), "đúng một phần"),
            h("span", { class: "small row nowrap", style: { gap: "6px" } }, ic("x", "#b4372a"), h("strong", null, cnt("wrong")), "chưa đúng"),
            h("span", { class: "small" }, "Gợi ý đã dùng: ", h("strong", null, String(hints))),
            secs != null ? h("span", { class: "small" }, "Thời gian: ", h("strong", null, E.util.fmtSec(secs))) : null)),
        rub.length ? h("div", { class: "stack", style: { gap: "8px" } }, rub.map(([k, v, m]) => h("div", { class: "rub" }, h("span", { class: "small strong" }, CRIT_LABEL[k]), E.ui.progressBar(Math.round(v), m, CRIT_LABEL[k]), h("strong", { class: "small", style: { textAlign: "right" } }, `${Math.round(v)}/${m}`)))) : null,
        tagList.length ? h("div", { class: "stack", style: { gap: "6px" } }, h("strong", { class: "h", style: { fontSize: "18px" } }, "Lỗi sai phổ biến"), tagList.map(([t, n]) => h("span", { class: "small" }, `• ${t} — ${n} lần`))) : null,
        !ai.length ? h("p", { class: "note" }, "Không có điểm số vì các câu được tự đánh giá. Mở app trong Shadowly (có API key) để AI chấm theo 5 tiêu chí.") : null,
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px" } },
          h("button", { type: "button", class: "btn btn-sm", onclick: () => { qi = 0; panel = "practice"; paint(); } }, "Xem lại từng câu"),
          h("button", { type: "button", class: "btn btn-sm", disabled: !(cnt("partial") + cnt("wrong")), onclick: () => { items.forEach((it) => { const a = gs.answers[it.id]; if (a && a.verdict !== "correct") { gs.drafts[it.id] = a.text; delete gs.answers[it.id]; } }); gs.finishedAt = null; E.store.save(); qi = null; panel = "practice"; paint(); } }, `Làm lại ${cnt("partial") + cnt("wrong")} câu chưa đúng`),
          h("button", { type: "button", class: "btn btn-sm btn-sky", onclick: () => { panel = "extra"; paint(); } }, "Luyện thêm bài tập"),
          nextP ? h("button", { type: "button", class: "btn btn-sm btn-primary", onclick: () => { gi++; qi = null; panel = "practice"; tab = "theory"; paint(); } }, `${String(gi + 2).padStart(2, "0")}. ${nextP.pattern.slice(0, 24)}`, icon("arrow", 14))
            : h("button", { type: "button", class: "btn btn-sm btn-primary", onclick: () => { if (!S().lessons[l.id]?.steps?.grammar) { E.store.setStep(l, "grammar", true); pats.forEach((x) => E.srs.add(x.id, "pattern")); } ctx.goNext(); } }, `Sang ${ctx.nextLabel || "bước tiếp"}`, icon("arrow", 14))));
    }

    paint();
    return root;
  };
})();
