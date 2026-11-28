/* Components dùng chung: shadowing line, speaking panel, interview runner, exercises, mistake form. */
(function () {
  const E = window.EFPD;
  const { h, icon, toast, speakBtn, vi, reveal, diffView } = E.ui;
  const S = () => E.store.state;

  /* ───────── Rate control (0.5 – 1.25x) ───────── */
  E.rateControl = function () {
    const wrap = h("div", { class: "seg", role: "group", "aria-label": "Tốc độ đọc" });
    const paint = () => wrap.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.r) === S().settings.rate)));
    [0.5, 0.75, 1, 1.25].forEach((r) => wrap.appendChild(h("button", { type: "button", "data-r": r, onclick: () => { S().settings.rate = r; E.store.save(); paint(); } }, r + "x")));
    paint(); return wrap;
  };

  /* ───────── Recorder button (ghi âm + nghe lại 1 câu) ───────── */
  function recorderControls(key, opts = {}) {
    const box = h("div", { class: "rec-controls" });
    let ctl = null; let autoStop = null;
    const paint = () => {
      const rec = E.recordings.get(key);
      box.replaceChildren(
        h("button", { class: "icon-btn rec" + (ctl ? " recording" : ""), type: "button", "aria-label": ctl ? "Dừng ghi âm" : "Ghi âm giọng bạn", title: ctl ? "Dừng ghi âm" : "Ghi âm giọng bạn", onclick: toggle }, icon(ctl ? "stop" : "mic", 16)),
        rec && !ctl ? E.boostAudio(h("audio", { controls: true, src: rec.url, class: "mini-audio", "aria-label": "Nghe lại bản ghi" }), rec) : null,
        rec && !ctl ? h("button", { class: "icon-btn sm", type: "button", "aria-label": "Xoá bản ghi", title: "Xoá bản ghi", onclick: () => { URL.revokeObjectURL(rec.url); E.recordings.delete(key); paint(); } }, icon("trash", 14)) : null,
      );
    };
    async function toggle() {
      if (ctl) { clearTimeout(autoStop); const c = ctl; ctl = null; const r = await c.stop(); const old = E.recordings.get(key); if (old) URL.revokeObjectURL(old.url); E.recordings.set(key, { ...r, at: Date.now() }); S().speaking.push({ id: E.util.uid(), at: new Date().toISOString(), ref: key, mode: "shadow", seconds: Math.round(r.seconds) }); E.store.activity(); paint();
        if (opts.ref && opts.out && E.canAssess && E.canAssess()) E.assess(opts.out, r.blob, opts.ref, key);
        return; }
      try { E.speech.stop(); ctl = await E.speech.record(); paint(); if (E.canAssess && E.canAssess()) autoStop = setTimeout(() => ctl && toggle(), E.MAX_REC_MS); } catch (e) { toast(e.message, "error"); }
    }
    if (!E.speech.recordSupported) { box.appendChild(h("span", { class: "muted small" }, "Trình duyệt không hỗ trợ ghi âm")); return box; }
    paint(); return box;
  }
  E.recorderControls = recorderControls;

  /* ───────── Shadowing line ───────── */
  E.shadowLine = function (line, key) {
    let looping = false; let loopTimer = null;
    const loopBtn = h("button", { class: "icon-btn", type: "button", "aria-label": "Lặp lại câu", title: "Lặp lại liên tục (bấm lần nữa để dừng)", "aria-pressed": "false" }, icon("repeat", 16));
    const playLoop = () => { if (!looping) return; E.speech.speak(line.en, { onend: () => { if (looping) loopTimer = setTimeout(playLoop, Math.max(1500, line.en.length * 70)); } }); };
    loopBtn.onclick = () => { looping = !looping; loopBtn.setAttribute("aria-pressed", String(looping)); loopBtn.classList.toggle("on", looping); clearTimeout(loopTimer); if (looping) playLoop(); else E.speech.stop(); };
    const out = h("div", { class: "sl-assess", "aria-live": "polite" });
    return h("div", { class: "shadow-line" },
      h("div", { class: "sl-text" }, h("p", { class: "en transcript", lang: "en" }, line.en), line.vi && h("p", null, vi(line.vi))),
      h("div", { class: "sl-actions" }, speakBtn(line.en, { label: "Nghe câu mẫu" }), loopBtn, recorderControls(key, { ref: line.en, out }),
        E.shadowly.link(line.en, E.backend && E.backend.ok ? "Luyện karaoke trong Shadowly" : "Luyện câu này trong Shadowly", "icon-btn", true)),
      out);
  };

  /* ───────── Mistake form ───────── */
  E.openMistakeForm = function (prefill = {}, onSaved) {
    E.ui.modal(prefill.id ? "Sửa lỗi trong sổ" : "Ghi vào sổ lỗi", (close) => {
      const f = { original: prefill.original || "", corrected: prefill.corrected || "", explainVi: prefill.explainVi || "", pattern: prefill.pattern || "" };
      const field = (k, label, rows, hint) => h("label", { class: "field" }, h("span", null, label), h("textarea", { rows, value: f[k], oninput: (e) => (f[k] = e.target.value) }), hint && h("small", { class: "muted" }, hint));
      return h("form", { class: "stack", onsubmit: (e) => {
        e.preventDefault();
        if (!f.original.trim() || !f.corrected.trim()) { toast("Cần có câu gốc và câu đã sửa.", "error"); return; }
        if (prefill.id) { Object.assign(S().mistakes.find((m) => m.id === prefill.id), f); }
        else { const id = "m-" + E.util.uid(); S().mistakes.unshift({ id, ...f, source: prefill.source || "", createdAt: new Date().toISOString() }); E.srs.add(id, "mistake"); }
        E.store.activity(); toast("Đã lưu vào sổ lỗi."); close(); onSaved && onSaved();
      } },
        field("original", "Câu gốc (câu bạn nói/viết)", 2),
        field("corrected", "Câu đã sửa", 2),
        field("explainVi", "Giải thích (tiếng Việt)", 2, "Ví dụ: has worked (Present Perfect); for + khoảng thời gian."),
        field("pattern", "Câu mẫu tái sử dụng (tuỳ chọn)", 2, "Một câu đúng của chính bạn dùng cùng cấu trúc."),
        h("div", { class: "row end" }, h("button", { type: "button", class: "btn btn-ghost", onclick: close }, "Huỷ"), h("button", { type: "submit", class: "btn btn-primary" }, "Lưu")));
    });
  };

  /* ───────── Exercises ───────── */
  const saveAnswer = (id, text, correct) => { S().answers[id] = { text, correct, at: new Date().toISOString() }; E.store.activity(); };
  function resultBox(ok, user, answer, explain, source) {
    return h("div", { class: "result " + (ok ? "ok" : "bad"), role: "status" },
      h("strong", null, ok ? "Chính xác!" : "Chưa đúng — so sánh với đáp án:"),
      !ok && diffView(user, answer),
      !ok && h("p", { class: "small muted" }, "Gạch ngang: từ thừa/sai trong câu của bạn · Gạch chân: từ cần có."),
      explain && h("p", { class: "small" }, vi(explain)),
      h("div", { class: "row" }, speakBtn(answer, { label: "Nghe đáp án", small: true }), h("span", { class: "en" }, answer),
        !ok && h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.openMistakeForm({ original: user, corrected: answer, explainVi: explain || "", source }) }, icon("plus", 14), "Lưu vào sổ lỗi")));
  }

  function orderEx(ex, source) {
    const bank = E.util.seededShuffle(ex.tokens.map((t, i) => ({ t, i })), ex.id);
    let picked = [];
    const prev = S().answers[ex.id];
    const zone = h("div", { class: "order-zone", "aria-label": "Câu của bạn", "aria-live": "polite" });
    const pool = h("div", { class: "order-pool", "aria-label": "Các từ" });
    const out = h("div");
    const paint = () => {
      zone.replaceChildren(...(picked.length ? picked.map((p) => h("button", { type: "button", class: "chip chip-on", onclick: () => { picked = picked.filter((x) => x !== p); paint(); } }, p.t)) : [h("span", { class: "muted small" }, "Bấm các từ bên dưới theo đúng thứ tự")]));
      pool.replaceChildren(...bank.filter((b) => !picked.includes(b)).map((b) => h("button", { type: "button", class: "chip", onclick: () => { picked.push(b); out.replaceChildren(); paint(); } }, b.t)));
    };
    paint();
    const check = () => { const user = picked.map((p) => p.t).join(" "); if (!user) return; const ok = E.text.sameText(user, ex.answer); saveAnswer(ex.id, user, ok); out.replaceChildren(resultBox(ok, user, ex.answer, null, source)); };
    return h("div", { class: "ex" }, h("p", { class: "ex-q" }, vi(ex.vi)), zone, pool,
      h("div", { class: "row" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: check }, "Check answer"), h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => { picked = []; out.replaceChildren(); paint(); } }, "Reset"),
        h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => toast(`Gợi ý: câu bắt đầu bằng “${ex.tokens[0]}” và có ${ex.tokens.length} từ.`) }, "Gợi ý"),
        prev && h("span", { class: "small muted" }, prev.correct ? "✓ Đã làm đúng" : "Lần trước chưa đúng")),
      out);
  }

  function fillEx(ex, source) {
    const parts = ex.text.split("___"); const vals = ex.answers.map(() => "");
    const out = h("div");
    const line = h("p", { class: "fill-line en" }, parts.map((p, i) => [p, i < ex.answers.length ? (ex.options
      ? h("select", { "aria-label": `Chỗ trống ${i + 1}`, onchange: (e) => (vals[i] = e.target.value) }, h("option", { value: "" }, "—"), ex.options.map((o) => h("option", { value: o }, o)))
      : h("input", { "aria-label": `Chỗ trống ${i + 1}`, size: 8, oninput: (e) => (vals[i] = e.target.value) })) : null]));
    const full = (arr) => parts.map((p, i) => p + (i < arr.length ? arr[i] : "")).join("");
    const check = () => { if (vals.some((v) => !v)) { toast("Hãy điền đủ chỗ trống.", "error"); return; } const ok = vals.every((v, i) => E.text.sameText(v, ex.answers[i])); saveAnswer(ex.id, full(vals), ok); out.replaceChildren(resultBox(ok, full(vals), full(ex.answers), null, source)); };
    return h("div", { class: "ex" }, h("p", { class: "ex-q" }, vi(ex.vi)), line,
      h("div", { class: "row" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: check }, "Check answer")), out);
  }

  function fixEx(ex, source) {
    let val = S().answers[ex.id]?.text || ex.wrong; const out = h("div");
    const ta = h("textarea", { rows: 2, value: val, "aria-label": "Sửa câu", oninput: (e) => (val = e.target.value), lang: "en", spellcheck: "false" });
    const check = () => { const ok = E.text.sameText(val, ex.answer); saveAnswer(ex.id, val, ok); out.replaceChildren(resultBox(ok, val, ex.answer, ex.explainVi, source)); };
    return h("div", { class: "ex" }, h("p", { class: "ex-q" }, "Sửa lỗi sai trong câu:"), h("p", { class: "en wrong-line" }, ex.wrong), ta,
      h("div", { class: "row" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: check }, "Check answer"), h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => { val = ex.wrong; ta.value = val; out.replaceChildren(); } }, "Reset")), out);
  }

  function completeEx(ex) {
    let val = S().answers[ex.id]?.text || ex.start.replace(/…$/, " ").replace(/\.\.\.$/, " ");
    const ta = h("textarea", { rows: 2, value: val, "aria-label": "Hoàn thành câu", lang: "en", oninput: (e) => (val = e.target.value) });
    return h("div", { class: "ex" }, h("p", { class: "ex-q" }, "Hoàn thành câu bằng trải nghiệm của bạn (câu mở — không chấm tự động):"),
      h("p", { class: "en" }, ex.start), h("p", { class: "small" }, vi(ex.hintVi)), ta,
      h("div", { class: "row" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: () => { if (!val.trim()) return; saveAnswer(ex.id, val, null); toast("Đã lưu câu của bạn. Hãy đọc to 2 lần."); } }, "Lưu câu"),
        speakBtn(() => val, { label: "Nghe câu của bạn", small: true }),
        reveal("Xem câu mẫu", () => h("p", { class: "en sample" }, ex.sample, " ", speakBtn(ex.sample, { small: true })))));
  }

  E.exercise = function (ex, source) {
    return ({ order: orderEx, fill: fillEx, fix: fixEx, complete: completeEx }[ex.kind] || (() => h("p", null, "Dạng bài chưa hỗ trợ")))(ex, source);
  };

  /* ───────── Dictation button (speech-to-text vào textarea) ───────── */
  function dictateBtn(ta, onChange) {
    if (!E.speech.sttSupported) return null;
    let l = null; let base = "";
    const b = h("button", { class: "icon-btn", type: "button", "aria-label": "Nói để nhập", title: "Nói để nhập (speech-to-text)" }, icon("mic", 16));
    b.onclick = () => {
      if (l) { l.stop(); l = null; b.classList.remove("recording"); return; }
      base = ta.value ? ta.value.trim() + " " : "";
      l = E.speech.listen((fin, interim) => { ta.value = base + fin + (interim ? " " + interim : ""); onChange(ta.value); }, (err) => { toast(err, "error"); l = null; b.classList.remove("recording"); });
      if (l) b.classList.add("recording");
    };
    return b;
  }

  E.translationItem = function (t) {
    let val = S().answers[t.id]?.text || "";
    const out = h("div");
    const ta = h("textarea", { rows: 2, value: val, placeholder: "Nói hoặc gõ câu tiếng Anh của bạn trước…", "aria-label": "Câu dịch của bạn", lang: "en", oninput: (e) => (val = e.target.value) });
    const show = () => {
      if (val.trim()) saveAnswer(t.id, val, null);
      out.replaceChildren(h("div", { class: "answers" },
        h("div", { class: "ans" }, h("span", { class: "tag" }, "Basic"), h("p", { class: "en" }, t.basic), speakBtn(t.basic, { small: true })),
        h("div", { class: "ans" }, h("span", { class: "tag tag-alt" }, "Advanced"), h("p", { class: "en" }, t.advanced), speakBtn(t.advanced, { small: true })),
        t.keys?.length && h("div", { class: "keys" }, h("span", { class: "small muted" }, "Cấu trúc nên có:"),
          t.keys.map((k) => { const hit = val && E.text.hasKey(val, k); return h("span", { class: "chip " + (val ? (hit ? "chip-ok" : "chip-miss") : "") }, val ? (hit ? "✓ " : "○ ") : "", k); })),
        val.trim() && h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.openMistakeForm({ original: val, corrected: t.basic, source: t.id }) }, icon("plus", 14), "Lưu vào sổ lỗi")));
    };
    return h("div", { class: "ex" }, h("p", { class: "ex-q", lang: "vi" }, t.vi), h("div", { class: "row nowrap" }, ta, dictateBtn(ta, (v) => (val = v))),
      h("div", { class: "row" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: show }, "Xem đáp án")), out);
  };

  /* ───────── Speaking panel ───────── */
  const DEFAULT_CHECK = ["Trả lời đúng trọng tâm câu hỏi", "Có cấu trúc rõ (mở – ý chính – ví dụ – kết)", "Có ví dụ cụ thể từ dự án thật", "Dùng ít nhất 2 cụm từ/cấu trúc của bài", "Không đọc kịch bản", "Nói lại lần 2 tốt hơn lần 1"];
  /**
   * opts: { ref, question:{en,vi}, seconds:[min,max], guide: Node|null, sample:{basic,advanced}|null, followUps:[{en,vi}|string], checklist, mode, autoAsk, hideQuestion }
   */
  E.speakingPanel = function (opts) {
    const [minS, maxS] = opts.seconds || [30, 90];
    const root = h("div", { class: "speak-panel" });
    let attempt = 0; let ctl = null, listener = null, t0 = 0, timer = null; let transcript = ""; let current = null;
    const qText = h("p", { class: "q-en en", lang: "en" }, opts.question.en);
    if (opts.hideQuestion) qText.classList.add("blurred");
    const qCard = h("div", { class: "q-card" },
      h("div", { class: "row between" }, h("span", { class: "eyebrow" }, "Interviewer"), h("div", { class: "row" }, speakBtn(opts.question.en, { label: "Nghe câu hỏi" }),
        opts.hideQuestion && h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => qText.classList.toggle("blurred") }, icon("eye", 14), "Hiện chữ"))),
      qText, opts.question.vi && h("p", null, vi(opts.question.vi)));
    const clock = h("span", { class: "clock", "aria-live": "off" }, "0:00");
    const meter = h("div", { class: "target" }, h("span", { class: "small muted" }, `Mục tiêu ${minS}–${maxS} giây`));
    const live = h("p", { class: "live-transcript", "aria-live": "polite" });
    const startBtn = h("button", { class: "btn btn-record", type: "button" }, icon("mic", 18), "Bắt đầu nói");
    const resultArea = h("div");
    startBtn.onclick = () => (ctl || listener || timer ? stop() : start());
    async function start() {
      E.speech.stop(); attempt++; transcript = ""; live.textContent = ""; resultArea.replaceChildren();
      if (E.speech.recordSupported) { try { ctl = await E.speech.record(); } catch (e) { toast(e.message + " Bạn vẫn có thể nói và nhập transcript thủ công.", "error"); ctl = null; } }
      listener = E.speech.listen((fin, interim) => { transcript = fin; live.textContent = fin + (interim ? " " + interim : ""); }, (err) => toast(err + " Hãy nhập transcript thủ công sau khi nói.", "error"));
      t0 = Date.now(); timer = setInterval(() => { const s = (Date.now() - t0) / 1000; clock.textContent = E.util.fmtSec(s); clock.className = "clock " + (s < minS ? "" : s <= maxS ? "ok" : "over"); }, 250);
      startBtn.classList.add("recording"); startBtn.replaceChildren(icon("stop", 18), "Dừng");
    }
    async function stop() {
      clearInterval(timer); timer = null; const secs = Math.round((Date.now() - t0) / 1000);
      if (listener) { transcript = listener.stop() || transcript; listener = null; }
      let audio = null; if (ctl) { audio = await ctl.stop(); ctl = null; }
      startBtn.classList.remove("recording"); startBtn.replaceChildren(icon("mic", 18), attempt ? "Nói lại" : "Bắt đầu nói");
      const entry = { id: E.util.uid(), at: new Date().toISOString(), ref: opts.ref, mode: opts.mode || "guided", seconds: secs, transcript: transcript, attempt, checklist: [] };
      S().speaking.push(entry); if (opts.ref && opts.ref.startsWith("q-")) S().questionsPracticed[opts.ref] = (S().questionsPracticed[opts.ref] || 0) + 1;
      E.store.activity(); current = entry;
      if (audio) { const key = `${opts.ref}#${attempt}`; E.recordings.set(key, { ...audio, at: Date.now() }); }
      renderResult(entry, audio);
      opts.onAnswered && opts.onAnswered(entry);
    }
    function renderResult(entry, audio) {
      const ta = h("textarea", { rows: 4, value: entry.transcript, lang: "en", "aria-label": "Transcript câu trả lời", placeholder: E.speech.sttSupported ? "Transcript tự động (sửa lại cho đúng điều bạn đã nói)…" : "Trình duyệt không có speech-to-text. Hãy gõ lại điều bạn đã nói để tự soát lỗi…" });
      const stats = h("p", { class: "small muted" });
      const paintStats = () => { const w = E.text.words(ta.value).length; stats.textContent = `Thời lượng ${E.util.fmtSec(entry.seconds)} · ${w} từ${w && entry.seconds ? ` · ~${Math.round(w / (entry.seconds / 60))} từ/phút` : ""} · ${entry.seconds < minS ? "ngắn hơn mục tiêu" : entry.seconds > maxS ? "dài hơn mục tiêu" : "đúng thời lượng mục tiêu"}`; };
      ta.oninput = () => { entry.transcript = ta.value; paintStats(); E.store.save(); };
      paintStats();
      const checks = (opts.checklist || DEFAULT_CHECK).map((c) => h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { entry.checklist = e.target.checked ? [...entry.checklist, c] : entry.checklist.filter((x) => x !== c); E.store.save(); } }), h("span", null, c)));
      resultArea.replaceChildren(h("div", { class: "result-card" },
        h("h4", null, `Lượt ${entry.attempt}`),
        audio ? E.boostAudio(h("audio", { controls: true, src: audio.url, "aria-label": "Nghe lại câu trả lời" }), audio) : h("p", { class: "small muted" }, "Không có bản ghi âm (micro chưa được cấp quyền hoặc không hỗ trợ)."),
        h("label", { class: "field" }, h("span", null, "Transcript"), ta), stats,
        h("p", { class: "small muted" }, E.backend && E.backend.ok ? "Câu trả lời tự do không có câu mẫu nên không chấm phát âm tự động. Để chấm phát âm: dùng “Luyện đọc & chấm phát âm” ở đáp án mẫu, hoặc nút Shadowly để chấm chính câu bạn vừa nói." : "App không chấm phát âm từ transcript. Muốn chấm phát âm, dùng Shadowly."),
        h("fieldset", { class: "checks" }, h("legend", null, "Tự đánh giá"), checks),
        h("div", { class: "row" },
          h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.openMistakeForm({ original: ta.value, source: opts.ref }) }, icon("plus", 14), "Ghi lỗi vào sổ"),
          E.shadowly.link(() => ta.value, "Chấm phát âm câu trả lời trong Shadowly"))));
    }
    const followBox = h("div");
    if (opts.followUps?.length) {
      followBox.appendChild(reveal("Câu hỏi đào sâu (follow-up)", () => h("ul", { class: "follow" }, opts.followUps.map((f) => {
        const fq = typeof f === "string" ? { en: f } : f;
        return h("li", null, speakBtn(fq.en, { small: true }), h("span", { class: "en" }, fq.en), fq.vi && h("span", null, " — ", vi(fq.vi)),
          h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.ui.modal("Follow-up", () => E.speakingPanel({ ref: (opts.ref || "") + ":fu", question: fq, seconds: [20, 60], mode: opts.mode, autoAsk: true })) }, "Trả lời"));
      }))));
    }
    if (opts.autoAsk) setTimeout(() => E.speech.speak(opts.question.en), 250);
    E.ui.append(root, [qCard, opts.guide || null,
      h("div", { class: "speak-bar" }, startBtn, clock, meter,
        !E.speech.sttSupported && h("span", { class: "small muted" }, "Speech-to-text chỉ có trên Chrome/Edge — bạn sẽ nhập transcript thủ công.")),
      live, resultArea,
      opts.sample && reveal("Xem đáp án mẫu (sau khi đã tự nói)", () => h("div", { class: "answers" },
        h("div", { class: "ans" }, h("span", { class: "tag" }, "Basic"), h("p", { class: "en" }, opts.sample.basic), h("div", { class: "row" }, speakBtn(opts.sample.basic, { small: true }), E.shadowly.link(opts.sample.basic, "Shadowly"))),
        opts.sample.advanced && h("div", { class: "ans" }, h("span", { class: "tag tag-alt" }, "Advanced"), h("p", { class: "en" }, opts.sample.advanced), h("div", { class: "row" }, speakBtn(opts.sample.advanced, { small: true }), E.shadowly.link(opts.sample.advanced, "Shadowly"))),
        h("div", { class: "row" }, h("button", { class: "btn btn-sm", type: "button", onclick: () => E.readAloud("Luyện đọc đáp án mẫu", opts.sample.basic, (opts.ref || "sample") + ":read") }, icon("mic", 14), E.backend && E.backend.ok ? "Luyện đọc & chấm phát âm (Basic)" : "Luyện đọc từng câu (Basic)")),
        h("p", { class: "small muted" }, "Đáp án mẫu để tham khảo ý và cấu trúc — đừng học thuộc. Ô [..] là thông tin bạn tự điền. Sau đó hãy nói lại bằng lời của bạn."))),
      followBox]);
    root.cleanup = () => { clearInterval(timer); listener && listener.stop(); ctl && ctl.stop(); };
    return root;
  };

  /* ───────── Interview runner ───────── */
  /** steps: [{en, vi, followUps:[string]}]. onFinish(summary). */
  E.interviewRunner = function ({ title, steps, ref, onFinish }) {
    const root = h("div", { class: "interview" });
    let i = 0; const answered = []; let hideText = true;
    const finish = () => {
      const secs = answered.reduce((a, e) => a + e.seconds, 0);
      root.replaceChildren(h("div", { class: "card" }, h("h3", null, "Tổng kết buổi phỏng vấn"),
        h("p", null, `${answered.length} câu trả lời · tổng thời gian nói ${E.util.fmtSec(secs)}`),
        answered.length ? h("ol", { class: "summary-list" }, answered.map((a) => h("li", null, h("strong", { class: "en" }, a.q), h("p", { class: "small" }, `${E.util.fmtSec(a.seconds)} — `, a.transcript ? h("span", { class: "en" }, a.transcript) : h("span", { class: "muted" }, "(không có transcript)"))))) : h("p", { class: "muted" }, "Bạn chưa trả lời câu nào."),
        h("p", { class: "small muted" }, "Đọc lại transcript, chọn 1–3 lỗi quan trọng nhất và ghi vào sổ lỗi."),
        h("div", { class: "row" }, h("button", { class: "btn btn-ghost", type: "button", onclick: () => E.openMistakeForm({ source: ref }) }, icon("plus", 16), "Ghi lỗi vào sổ"), h("button", { class: "btn", type: "button", onclick: () => { i = 0; answered.length = 0; show(); } }, "Làm lại"))));
      onFinish && onFinish({ answered, seconds: secs });
    };
    function show() {
      const st = steps[i];
      let fuIdx = 0;
      const panel = E.speakingPanel({ ref: `${ref}:${i}`, question: { en: st.en, vi: st.vi }, seconds: [30, 120], mode: "interview", autoAsk: true, hideQuestion: hideText, onAnswered: (e) => answered.push({ q: st.en, seconds: e.seconds, transcript: e.transcript }) });
      const fuArea = h("div");
      const fuBtn = st.followUps?.length ? h("button", { class: "btn btn-ghost", type: "button", onclick: () => {
        const q = st.followUps[fuIdx % st.followUps.length]; fuIdx++;
        fuArea.replaceChildren(h("h4", null, "Follow-up"), E.speakingPanel({ ref: `${ref}:${i}:fu`, question: { en: q }, seconds: [20, 60], mode: "interview", autoAsk: true, hideQuestion: hideText, onAnswered: (e) => answered.push({ q, seconds: e.seconds, transcript: e.transcript }) }));
      } }, "Interviewer hỏi tiếp (follow-up)") : null;
      root.replaceChildren(
        h("div", { class: "row between" }, h("span", { class: "eyebrow" }, `${title} · Câu ${i + 1}/${steps.length}`),
          h("label", { class: "check" }, h("input", { type: "checkbox", checked: hideText, onchange: (e) => { hideText = e.target.checked; root.querySelectorAll(".q-en").forEach((q) => q.classList.toggle("blurred", hideText)); } }), h("span", null, "Chỉ nghe (ẩn chữ câu hỏi)"))),
        E.ui.progressBar(i, steps.length, "Tiến độ phỏng vấn"),
        panel, fuArea,
        h("div", { class: "row between interview-nav" },
          h("button", { class: "btn btn-ghost", type: "button", disabled: i === 0, onclick: () => { i--; show(); } }, icon("back", 16), "Câu trước"),
          fuBtn,
          i < steps.length - 1 ? h("button", { class: "btn btn-primary", type: "button", onclick: () => { i++; show(); } }, "Câu tiếp", icon("arrow", 16)) : h("button", { class: "btn btn-primary", type: "button", onclick: finish }, "Kết thúc & tổng kết")));
    }
    show();
    return root;
  };
})();
