/* Bước 1 · Vocabulary: bảng từ vựng, chấm phát âm từng từ / câu ví dụ, Import hàng loạt, Gợi ý từ bằng AI. */
(function () {
  const E = window.EFPD;
  const { h, icon, toast, speakBtn, vi, modal, stars } = E.ui;
  const S = () => E.store.state;
  const BADGES = ["#ffe59a", "#bfe0ff", "#bff0d8", "#ffd3c2"];
  const WORD_MAX_MS = 6000, SENT_MAX_MS = 20000;

  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "word";
  const normWord = (s) => E.text.norm(s).replace(/^(a|an|the) /, "");
  const allKnown = () => new Map(E.idx.allPhrases().map((p) => [normWord(p.en), p]));
  const scoreOf = (id) => (S().wordScores ||= {})[id] || {};
  const practised = (id) => { const x = scoreOf(id); return !!(x.word || x.sentence); };

  /* ───────── Ghi âm + chấm 1 mục (từ hoặc câu) ───────── */
  const active = { ctl: null, key: null, timer: null, tick: null };
  async function stopActive() {
    if (!active.ctl) return null;
    clearTimeout(active.timer); clearInterval(active.tick);
    const c = active.ctl; active.ctl = null; const key = active.key; active.key = null;
    return { key, rec: await c.stop() };
  }
  /**
   * Bấm mic: bắt đầu ghi; bấm lần nữa (hoặc hết giờ) → dừng, lưu, chấm (nếu có Shadowly).
   * kind: "word" | "sentence". onState(state) để vẽ lại ô.
   */
  async function toggleRecord(item, kind, onState) {
    const key = `${item.id}:${kind}`;
    if (active.ctl && active.key === key) { await finish(); return; }
    if (active.ctl) await finish(true);
    try { E.speech.stop(); active.ctl = await E.speech.record(); }
    catch (e) { toast(e.message, "error"); return; }
    active.key = key; active.t0 = Date.now(); active.onState = onState; active.item = item; active.kind = kind;
    onState({ recording: true, secs: 0 });
    active.tick = setInterval(() => onState({ recording: true, secs: Math.floor((Date.now() - active.t0) / 1000) }), 500);
    active.timer = setTimeout(() => finish(), kind === "word" ? WORD_MAX_MS : SENT_MAX_MS);
  }
  async function finish(silent) {
    const { item, kind, onState } = active;
    const out = await stopActive(); if (!out) return;
    const k = `vocab:${item.id}:${kind}`;
    const old = E.recordings.get(k); if (old) URL.revokeObjectURL(old.url);
    E.recordings.set(k, { ...out.rec, at: Date.now() });
    S().speaking.push({ id: E.util.uid(), at: new Date().toISOString(), ref: k, mode: "vocab", seconds: Math.round(out.rec.seconds) });
    const ws = ((S().wordScores ||= {})[item.id] ||= {});
    const prev = ws[kind];
    ws[kind] = { score: prev?.score ?? null, weak: prev?.weak || [], at: new Date().toISOString() };
    E.store.activity();
    if (silent) { onState({}); return; }
    if (E.canAssess && E.canAssess()) {
      onState({ scoring: true });
      try {
        const ref = kind === "word" ? item.en : item.ex.en;
        const { score, weak } = await E.assessRaw(out.rec.blob, ref, k);
        ws[kind] = { score, weak, at: new Date().toISOString() }; E.store.save();
      } catch (e) { toast("Không chấm được: " + e.message, "error"); }
    }
    onState({});
  }
  E.vocabStopRecording = () => stopActive();
  window.addEventListener("hashchange", () => { if (active.ctl) stopActive(); });

  /* ───────── Bảng từ vựng ───────── */
  E.vocabStep = function (l, ctx) {
    const root = h("section", { class: "step-body", style: { gap: "24px" } });
    const canScore = E.canAssess && E.canAssess();
    function paint() {
      if (root.isConnected) E.refreshPills();
      const items = E.idx.vocabOf(l);
      const own = (S().customVocab[l.id] || []).length;
      const done = items.filter((v) => practised(v.id)).length;
      const scored = items.map((v) => scoreOf(v.id).word?.score).filter((x) => x != null);
      const avg = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
      const weakN = items.filter((v) => { const s = scoreOf(v.id).word?.score; return s != null && s < 70; }).length;
      const stepDone = !!S().lessons[l.id]?.steps?.vocab;
      const stat = (label, value, sub, bg, extra) => h("div", { class: "stat", style: { background: bg } }, h("span", { class: "stat-label" }, label), h("strong", null, value), extra || null, sub && h("span", { class: "small" }, sub));
      root.replaceChildren(
        h("div", { class: "row", style: { gap: "16px" } }, h("h2", { style: { margin: 0 } }, "Từ vựng hôm nay"),
          h("p", { class: "bubble" }, canScore ? "Đọc to từng từ nha! Mỗi từ được chấm tối đa 3 sao." : "Nghe mẫu, ghi âm rồi nghe lại để so sánh nha!")),
        h("div", { class: "vstats" },
          stat("Từ trong bài", String(items.length), `${items.length - own} có sẵn · ${own} bạn thêm`, "#bfe0ff"),
          stat("Đã luyện", h("span", null, String(done), h("span", { style: { fontSize: "20px" } }, `/${items.length}`)), null, "#fff", E.ui.progressBar(done, items.length, "Số từ đã luyện")),
          stat("Phát âm trung bình", avg == null ? "—" : String(avg), avg == null ? (canScore ? "Chưa có lượt chấm" : "Chấm điểm khi mở trong Shadowly") : `${weakN} từ cần luyện lại`, "#ffe59a"),
          stat("Thời gian", `${E.stepMeta(l).vocab[1]} phút`, "Gợi ý cho bước này", "#bff0d8")),
        h("div", { class: "row between", style: { gap: "12px" } },
          h("div", { class: "row", style: { gap: "12px" } },
            h("button", { class: "btn", type: "button", onclick: () => openImport(l, paint) }, icon("upload", 18), "Import từ vựng"),
            h("button", { class: "btn btn-sky", type: "button", onclick: () => openSuggest(l, paint) }, icon("sparkle", 18), "Gợi ý từ liên quan")),
          h("div", { class: "row", style: { gap: "12px" } }, playAllBtn(items), meaningBtn())),
        h("div", { class: "vtable-wrap" }, h("table", { class: "vtable" },
          h("thead", null, h("tr", null,
            h("th", { scope: "col", style: { width: "64px", textAlign: "center" } }, "#"),
            h("th", { scope: "col", style: { width: "26%" } }, "Từ vựng"),
            h("th", { scope: "col", style: { width: "14%" } }, "Nghĩa"),
            h("th", { scope: "col", style: { width: "184px" } }, "Phát âm từ"),
            h("th", { scope: "col" }, "Ví dụ ", h("small", null, canScore ? "· đọc cả câu để chấm" : "· đọc cả câu để luyện")))),
          h("tbody", null, items.map((v, i) => row(l, v, i, paint))))),
        h("footer", { class: "lesson-foot" },
          h("p", null, stepDone ? "Đã qua màn này. Các từ đã có trong lịch ôn (1 → 3 → 7 → 14 → 30 ngày)." : `Qua màn để lưu tiến độ, đưa ${items.length} từ vào lịch ôn (1 → 3 → 7 → 14 → 30 ngày) và sang ${ctx.nextLabel || "bước tiếp"}.`),
          h("button", { class: "btn btn-primary btn-lg", type: "button", onclick: () => {
            stopActive();
            if (!stepDone) { E.store.setStep(l, "vocab", true); items.forEach((v) => E.srs.add(v.id, "phrase")); toast("Đã lưu tiến độ và thêm từ vào lịch ôn."); }
            ctx.goNext();
          } }, stepDone ? `Sang ${ctx.nextLabel || "bước tiếp"}` : `Qua màn · ${ctx.nextLabel || "Tiếp"}`, icon("arrow", 18))),
        h("p", { class: "note" }, canScore
          ? "Sao = điểm phát âm quy đổi: từ 85 điểm 3 sao · 70–84 2 sao · 50–69 1 sao. Điểm do AI nghe và chấm nên có thể dao động nhẹ giữa các lần. Mic xanh mint = đã luyện."
          : "Đang mở ngoài Shadowly nên chưa chấm điểm được: ghi âm vẫn được lưu là đã luyện và nghe lại trong phiên. Mic xanh mint = đã luyện."));
    }
    paint();
    return root;
  };

  function meaningBtn() {
    const on = () => document.body.classList.contains("hide-meaning");
    const b = h("button", { class: "btn", type: "button", "aria-pressed": String(on()), onclick: () => { document.body.classList.toggle("hide-meaning"); b.setAttribute("aria-pressed", String(on())); b.lastChild.textContent = on() ? "Hiện nghĩa" : "Ẩn nghĩa"; } }, icon("eye", 18), on() ? "Hiện nghĩa" : "Ẩn nghĩa");
    return b;
  }
  function playAllBtn(items) {
    let playing = false; let i = 0;
    const b = h("button", { class: "btn", type: "button", "aria-pressed": "false" }, icon("play", 16), "Nghe lần lượt");
    const step = () => {
      if (!playing || i >= items.length) { stop(); return; }
      document.querySelectorAll(".vtable tr.playing").forEach((r) => r.classList.remove("playing"));
      E.speech.speak(items[i].en, { onend: () => { i++; setTimeout(step, 700); } });
    };
    const stop = () => { playing = false; b.setAttribute("aria-pressed", "false"); b.replaceChildren(icon("play", 16), "Nghe lần lượt"); };
    b.onclick = () => { if (playing) { E.speech.stop(); stop(); return; } playing = true; i = 0; b.setAttribute("aria-pressed", "true"); b.replaceChildren(icon("stop", 16), "Dừng"); step(); };
    return b;
  }

  function row(l, v, i, repaint) {
    const custom = String(v.id).startsWith("u-");
    const wordCell = h("td", { class: "td" });
    const pronCell = h("td");
    const exCell = h("td");
    const paintPron = (st = {}) => {
      const sc = scoreOf(v.id).word;
      const recKey = `vocab:${v.id}:word`;
      const mic = h("button", { type: "button", class: "icon-btn" + (st.recording ? " recording" : sc ? " done" : ""), "aria-label": st.recording ? "Dừng ghi âm" : sc ? "Đọc lại từ này" : "Đọc từ này để chấm", title: st.recording ? "Dừng ghi âm" : "Ghi âm từ này",
        onclick: () => toggleRecord(v, "word", (x) => { paintPron(x); if (!x.recording && !x.scoring) repaint(); }) }, icon(st.recording ? "stop" : "mic", 18));
      const info = h("div", { class: "pron-info" });
      if (st.recording) info.appendChild(h("span", { class: "live", role: "status" }, `Đang nghe bạn… 0:${String(st.secs || 0).padStart(2, "0")}`));
      else if (st.scoring) info.appendChild(h("span", { class: "idle assess-loading", role: "status" }, "Đang chấm…"));
      else if (sc && sc.score != null) {
        info.append(stars(sc.score), h("span", { class: "weak-txt" }, sc.weak?.length ? `Cần luyện: ${sc.weak.slice(0, 3).join(", ")}` : sc.score >= 85 ? "Tốt lắm!" : "Nghe mẫu ở 0.75x rồi thử lại"));
      } else if (sc) info.appendChild(h("span", { class: "idle", style: { color: "#1f7a4d" } }, "Đã luyện"));
      else info.appendChild(h("span", { class: "idle" }, "Chưa luyện"));
      const rec = E.recordings.get(recKey);
      if (rec && !st.recording && !st.scoring) info.appendChild(h("button", { type: "button", class: "btn btn-ghost btn-sm", style: { alignSelf: "flex-start", padding: 0 }, onclick: () => new Audio(rec.url).play() }, icon("play", 12), "Nghe lại giọng bạn"));
      pronCell.replaceChildren(h("div", { class: "pron" }, mic, info));
    };
    const paintEx = (st = {}) => {
      const sc = scoreOf(v.id).sentence;
      if (!v.ex || !v.ex.en) { exCell.replaceChildren(h("span", { class: "small faint" }, "Chưa có câu ví dụ")); return; }
      const recKey = `vocab:${v.id}:sentence`;
      const readBtn = h("button", { type: "button", class: "pill-btn" + (st.recording ? " recording" : sc ? " done" : ""), "aria-label": st.recording ? "Dừng ghi âm câu" : "Đọc câu ví dụ để chấm",
        onclick: () => toggleRecord(v, "sentence", (x) => { paintEx(x); if (!x.recording && !x.scoring) repaint(); }) }, icon(st.recording ? "stop" : "mic", 14), st.recording ? `Dừng · 0:${String(st.secs || 0).padStart(2, "0")}` : sc ? "Đọc lại câu" : "Đọc câu");
      const rec = E.recordings.get(recKey);
      exCell.replaceChildren(h("div", { class: "exbox" },
        speakBtn(v.ex.en, { small: true, label: "Nghe câu ví dụ" }),
        h("div", { class: "ex-t" }, h("span", { lang: "en" }, v.ex.en), v.ex.vi ? h("span", { class: "small", style: { color: "#46557a" } }, vi(v.ex.vi)) : null,
          h("div", { class: "ex-read" }, readBtn,
            st.scoring ? h("span", { class: "small assess-loading", role: "status" }, "Đang chấm…") : sc && sc.score != null ? stars(sc.score, true) : null,
            rec && !st.recording && !st.scoring ? h("button", { type: "button", class: "icon-btn sm", "aria-label": "Nghe lại giọng bạn đọc câu", onclick: () => new Audio(rec.url).play() }, icon("play", 12)) : null))));
    };
    const tags = [];
    if (custom) tags.push(h("span", { class: "src-tag" + (v.source === "ai" ? " ai" : "") }, v.source === "ai" ? "AI gợi ý" : "Bạn thêm"));
    if (custom && v.aiFilled && v.source !== "ai") tags.push(h("span", { class: "src-tag ai" }, "AI điền"));
    if (custom && !v.ipa) tags.push(h("span", { class: "src-tag miss" }, "Chưa có phiên âm"));
    wordCell.appendChild(h("div", { class: "word" }, speakBtn(v.en, { label: `Nghe phát âm ${v.en}` }),
      h("div", { class: "word-t" },
        h("div", { class: "row", style: { gap: "8px", alignItems: "center" } }, h("strong", { lang: "en" }, v.en), ...tags),
        v.ipa ? h("span", { class: "ipa" }, v.ipa) : null,
        v.stress ? h("span", { class: "stress" }, v.stress) : null,
        h("div", { class: "row", style: { gap: "4px", marginTop: "4px" } }, E.ui.bookmarkBtn(v.id),
          custom ? h("button", { type: "button", class: "icon-btn sm", "aria-label": `Xoá từ ${v.en}`, title: "Xoá từ bạn đã thêm", onclick: () => E.ui.confirmBox(`Xoá “${v.en}” khỏi bài này? Điểm phát âm và lịch ôn của từ này cũng bị xoá.`, "Xoá", () => {
            S().customVocab[l.id] = (S().customVocab[l.id] || []).filter((x) => x.id !== v.id);
            delete S().wordScores[v.id]; E.srs.remove(v.id); S().bookmarks = S().bookmarks.filter((x) => x !== v.id); E.store.save(); repaint();
          }) }, icon("trash", 14)) : null))));
    paintPron(); paintEx();
    return h("tr", null,
      h("td", { style: { textAlign: "center" } }, h("span", { class: "num", style: { background: BADGES[i % 4] } }, String(i + 1))),
      wordCell,
      h("td", null, h("div", { class: "l1 vmean", style: { fontWeight: 800 } }, v.vi ? vi(v.vi) : h("span", { class: "faint" }, "—"))),
      pronCell, exCell);
  }

  /* ───────── Import hàng loạt ───────── */
  function parseLines(text) {
    return text.split(/\r?\n/).map((ln) => ln.trim()).filter(Boolean).map((ln) => {
      const m = ln.match(/^(.+?)\s*(?:\t|\s-\s|\s–\s|,|;|:)\s*(.+)$/);
      const en = (m ? m[1] : ln).replace(/^["']|["']$/g, "").trim();
      const viT = m ? m[2].replace(/^["']|["']$/g, "").trim() : "";
      return { en: en.slice(0, 80), vi: viT.slice(0, 120) };
    }).filter((x) => /[a-z]/i.test(x.en));
  }
  const topicOf = (l) => ({ en: l.title.en, vi: l.title.vi });

  function addWords(l, words, toSrs) {
    const list = (S().customVocab[l.id] ||= []);
    for (const w of words) {
      const id = `u-${slug(w.en)}-${Math.random().toString(36).slice(2, 6)}`;
      list.push({ id, en: w.en, ipa: w.ipa || "", stress: w.stress || "", vi: w.vi || "", ex: { en: w.exEn || "", vi: w.exVi || "" }, source: w.source || "import", aiFilled: !!w.aiFilled, addedAt: new Date().toISOString() });
      if (toSrs) E.srs.add(id, "phrase");
    }
    E.store.activity();
  }

  function openImport(l, done) {
    const opts = { personalize: true, skipDup: true, srs: true };
    let text = ""; let mode = "paste";
    modal(`Import từ vựng vào Day ${l.day} · ${l.title.en}`, (close) => {
      const body = h("div", { class: "stack", style: { gap: "16px" } });
      const step1 = () => {
        const counter = h("span", null);
        const ta = h("textarea", { rows: 8, lang: "en", value: text, placeholder: "design handoff\nstakeholder - bên liên quan\nusability testing", "aria-label": "Danh sách từ, mỗi dòng một từ hoặc cụm từ", oninput: (e) => { text = e.target.value; paintCount(); } });
        const file = h("input", { type: "file", accept: ".csv,.txt,text/plain,text/csv", "aria-label": "Chọn file .csv hoặc .txt", onchange: async (e) => { const f = e.target.files[0]; if (!f) return; text = (await f.text()).slice(0, 20000); ta.value = text; mode = "paste"; paintTabs(); paintCount(); } });
        const go = h("button", { class: "btn btn-mint", type: "button" }, "Xử lý");
        const paintCount = () => { const n = parseLines(text).length; counter.textContent = `${n} dòng · tối đa 50 dòng mỗi lần`; go.textContent = n ? `Xử lý ${Math.min(n, 50)} từ →` : "Xử lý"; go.disabled = !n; };
        const tabP = h("button", { type: "button", class: "seg-b", role: "tab" }, "Dán danh sách");
        const tabF = h("button", { type: "button", class: "seg-b", role: "tab" }, "Tải file .csv / .txt");
        const pasteBox = h("label", { class: "field" }, "Danh sách từ — mỗi dòng 1 từ hoặc cụm từ", ta);
        const fileBox = h("div", { class: "field" }, h("span", null, "File .csv hoặc .txt — cột 1 là từ, cột 2 (tuỳ chọn) là nghĩa"), file);
        const paintTabs = () => { tabP.setAttribute("aria-pressed", String(mode === "paste")); tabF.setAttribute("aria-pressed", String(mode === "file")); pasteBox.hidden = mode !== "paste"; fileBox.hidden = mode !== "file"; };
        tabP.onclick = () => { mode = "paste"; paintTabs(); }; tabF.onclick = () => { mode = "file"; paintTabs(); };
        const chk = (k, label) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: opts[k], onchange: (e) => (opts[k] = e.target.checked) }), h("span", null, label));
        go.onclick = () => process(parseLines(text).slice(0, 50));
        body.replaceChildren(
          h("span", { class: "eyebrow" }, "BƯỚC 1/2"),
          h("div", { class: "seg", role: "tablist", "aria-label": "Cách import" }, tabP, tabF),
          pasteBox, fileBox,
          h("div", { class: "row between small faint strong" }, counter, h("span", null, "Có thể ghi nghĩa sau dấu “-” nếu muốn")),
          h("div", { class: "ai-note" }, icon("sparkle", 18), h("p", null, E.aiReady()
            ? ["Bạn chỉ cần nhập từ. AI (", E.aiName(), ") tự điền ", h("strong", null, "phiên âm, trọng âm, nghĩa và câu ví dụ"), " giống các từ có sẵn; giọng đọc và chấm phát âm dùng được ngay. Bạn xem lại ở bước 2 trước khi thêm."]
            : ["AI chưa bật (cần mở app trong Shadowly và cấu hình API key). Từ vẫn được thêm, nhưng ", h("strong", null, "chưa có phiên âm và câu ví dụ"), " — bạn tự điền nghĩa ở bước 2."])),
          h("fieldset", { class: "checks" }, h("legend", null, "Tuỳ chọn"),
            chk("personalize", "Câu ví dụ gắn với lĩnh vực của tôi (chấm công, SaaS, bất động sản…)"),
            chk("skipDup", "Bỏ qua từ đã có trong lộ trình"),
            chk("srs", "Đưa vào lịch ôn")),
          h("div", { class: "row end" }, h("button", { class: "btn btn-ghost", type: "button", onclick: close }, "Huỷ"), go));
        paintTabs(); paintCount();
      };
      async function process(words) {
        if (!words.length) return;
        let rows = words.map((w) => ({ ...w, ipa: "", stress: "", exEn: "", exVi: "", viSrc: w.vi ? "user" : "", aiFilled: false }));
        if (E.aiReady()) {
          body.replaceChildren(h("p", { class: "assess-loading", role: "status" }, `AI đang điền phiên âm, nghĩa và ví dụ cho ${words.length} từ…`));
          try {
            const res = await E.ai("enrich", { topic: topicOf(l), profile: E.profileBrief(), personalize: opts.personalize, words: words.map((w) => (w.vi ? { en: w.en, vi: w.vi } : { en: w.en })) });
            rows = words.map((w, i) => { const r = res.items[i] || {}; return { en: r.en || w.en, ipa: r.ipa || "", stress: r.stress || "", vi: w.vi || r.vi || "", viSrc: w.vi ? "user" : r.vi ? "ai" : "", exEn: r.exEn || "", exVi: r.exVi || "", aiFilled: true, provider: res.provider }; });
          } catch (e) { toast("AI chưa điền được: " + e.message + " Bạn vẫn thêm từ được.", "error"); }
        }
        const known = allKnown();
        rows.forEach((r) => { const k = known.get(normWord(r.en)); r.dup = k ? `Đã có ở Day ${k.lesson.day}` : ""; r.checked = !(opts.skipDup && r.dup); });
        step2(rows);
      }
      function step2(rows) {
        const addBtn = h("button", { class: "btn btn-mint", type: "button" });
        const paintBtn = () => { const n = rows.filter((r) => r.checked).length; addBtn.textContent = `Thêm ${n} từ vào bài`; addBtn.disabled = !n; };
        const editRow = (r, tr) => {
          const inp = (k, label, ph) => h("label", { class: "field" }, label, h("input", { type: "text", value: r[k], placeholder: ph || "", oninput: (e) => (r[k] = e.target.value) }));
          tr.replaceChildren(h("td", { colspan: 5 }, h("div", { class: "grid-2" }, inp("en", "Từ / cụm từ"), inp("vi", "Nghĩa"), inp("ipa", "Phiên âm IPA", "/…/"), inp("stress", "Trọng âm", "de-SIGN-er"), inp("exEn", "Câu ví dụ (EN)"), inp("exVi", "Câu ví dụ (VI)")),
            h("div", { class: "row end", style: { marginTop: "8px" } }, h("button", { class: "btn btn-sm", type: "button", onclick: () => { if (r.vi && r.viSrc !== "user") r.viSrc = "user"; tr.replaceWith(rowEl(r)); } }, icon("check", 14), "Xong"))));
        };
        const rowEl = (r) => {
          const tr = h("tr", { class: r.dup ? "dup" : "" });
          const cb = h("input", { type: "checkbox", checked: r.checked, "aria-label": `Chọn ${r.en}`, onchange: (e) => { r.checked = e.target.checked; paintBtn(); } });
          tr.append(h("td", null, cb),
            h("td", null, h("div", { class: "row nowrap", style: { alignItems: "flex-start", gap: "10px" } }, speakBtn(r.en, { small: true }),
              h("div", { class: "stack", style: { gap: "2px" } }, h("strong", null, r.en), r.ipa ? h("span", { class: "ipa" }, r.ipa) : h("span", { class: "small faint" }, "Chưa có phiên âm"), r.stress ? h("span", { class: "stress" }, r.stress) : null,
                r.dup ? h("span", { class: "tag tag-butter" }, r.dup) : null))),
            h("td", null, h("div", { class: "stack", style: { gap: "4px" } }, h("strong", null, r.vi || "—"), r.viSrc ? h("span", { class: "tag " + (r.viSrc === "user" ? "tag-alt" : "") }, r.viSrc === "user" ? "Bạn nhập" : "AI điền") : null)),
            h("td", null, r.exEn ? h("div", { class: "stack", style: { gap: "2px" } }, h("span", null, r.exEn), h("span", { class: "small muted" }, r.exVi)) : h("span", { class: "small faint" }, "—")),
            h("td", null, h("button", { class: "icon-btn sm", type: "button", "aria-label": `Sửa ${r.en}`, onclick: () => editRow(r, tr) }, icon("pencil", 14))));
          return tr;
        };
        addBtn.onclick = () => {
          const sel = rows.filter((r) => r.checked && r.en.trim());
          addWords(l, sel.map((r) => ({ ...r, source: "import" })), opts.srs);
          toast(`Đã thêm ${sel.length} từ vào Day ${l.day}.`); close(); done();
        };
        const filled = rows.filter((r) => r.aiFilled).length; const dups = rows.filter((r) => r.dup).length;
        body.replaceChildren(...[
          h("span", { class: "eyebrow" }, "BƯỚC 2/2"),
          h("div", { class: "row" }, filled ? h("span", { class: "tag tag-alt" }, icon("check", 14), `${E.aiName(rows[0].provider)} đã điền phiên âm, trọng âm, nghĩa, ví dụ cho ${filled} từ`) : h("span", { class: "tag tag-butter" }, "Chưa có AI — hãy kiểm tra và điền nghĩa"),
            dups ? h("span", { class: "tag tag-butter" }, `${dups} từ đã có trong lộ trình`) : null),
          h("div", { style: { overflowX: "auto" } }, h("table", { class: "rtable" },
            h("thead", null, h("tr", null, h("th", { style: { width: "36px" } }, h("span", { class: "sr-only" }, "Chọn")), h("th", { style: { width: "34%" } }, "Từ vựng"), h("th", { style: { width: "20%" } }, "Nghĩa"), h("th", null, "Ví dụ"), h("th", { style: { width: "44px" } }, h("span", { class: "sr-only" }, "Sửa")))),
            h("tbody", null, rows.map(rowEl)))),
          filled ? h("p", { class: "callout callout-warn", style: { margin: 0 } }, "Phiên âm, nghĩa và ví dụ do AI điền — nên nghe thử và sửa nếu cần. Câu ví dụ không tự thêm thành tích hay số liệu về bạn.") : null,
          h("div", { class: "row between" }, h("button", { class: "btn", type: "button", onclick: step1 }, icon("back", 16), "Sửa danh sách"),
            h("div", { class: "row" }, h("button", { class: "btn btn-ghost", type: "button", onclick: close }, "Huỷ"), addBtn))].filter(Boolean));
        paintBtn();
      }
      step1();
      return body;
    }, { wide: true });
  }

  /* ───────── Gợi ý từ liên quan (AI) ───────── */
  function openSuggest(l, done) {
    let focus = "topic"; let items = [];
    modal("Gợi ý từ liên quan", (close) => {
      const body = h("div", { class: "stack", style: { gap: "16px" } });
      if (!E.aiReady()) {
        body.append(h("div", { class: "callout callout-warn" }, h("p", { style: { margin: 0 } }, E.backend.ok ? "Chưa cấu hình AI trong Shadowly. Thêm ANTHROPIC_API_KEY hoặc OPENAI_API_KEY vào .env.local rồi khởi động lại." : "Gợi ý từ cần mở app trong Shadowly (đã đăng nhập) để gọi AI. Trong lúc này bạn có thể dùng Import để tự thêm từ.")),
          h("div", { class: "row end" }, h("button", { class: "btn", type: "button", onclick: () => { close(); openImport(l, done); } }, icon("upload", 16), "Mở Import"), h("button", { class: "btn btn-primary", type: "button", onclick: close }, "Đóng")));
        return body;
      }
      const list = h("ul", { class: "sug-list" });
      const addBtn = h("button", { class: "btn btn-mint", type: "button" }, "Thêm 0 từ vào bài");
      const status = h("p", { class: "small muted", role: "status", style: { margin: 0 } });
      const paintBtn = () => { const n = items.filter((x) => x.checked).length; addBtn.textContent = `Thêm ${n} từ vào bài`; addBtn.disabled = !n; };
      const chips = h("div", { class: "row" }, h("span", { class: "small strong" }, "Muốn gợi ý về:"),
        [["topic", "Theo chủ đề bài"], ["projects", "Theo dự án của tôi"], ["advanced", "Từ đồng nghĩa nâng cao"]].map(([k, lb]) => h("button", { type: "button", class: "chip", "aria-pressed": String(k === focus), onclick: (e) => { focus = k; chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); load(); } }, lb)));
      async function load() {
        list.replaceChildren(); status.textContent = `${E.aiName()} đang gợi ý…`; status.classList.add("assess-loading"); addBtn.disabled = true;
        try {
          const res = await E.ai("suggest", { topic: topicOf(l), profile: E.profileBrief(), focus, existing: E.idx.allPhrases().map((p) => p.en).slice(0, 120), count: 6 });
          const known = allKnown();
          items = res.items.filter((x) => !known.has(normWord(x.en))).map((x) => ({ ...x, checked: false, provider: res.provider }));
          status.textContent = items.length ? `${E.aiName(res.provider)} dựa trên: chủ đề “${l.title.en}” · ${E.idx.vocabOf(l).length} cụm từ đã có · profile của bạn` : "Không có gợi ý mới — thử nhóm khác.";
          list.replaceChildren(...items.map((x) => {
            const cb = h("input", { type: "checkbox", "aria-label": `Chọn ${x.en}`, onchange: (e) => { x.checked = e.target.checked; paintBtn(); } });
            return h("li", null, cb,
              h("div", { class: "stack", style: { gap: "2px" } }, h("div", { class: "row" }, h("strong", { style: { fontSize: "16px" } }, x.en), h("span", { class: "strong muted" }, x.vi)),
                h("span", { class: "small muted" }, h("span", { class: "ipa" }, x.ipa), " · ", h("span", { class: "stress" }, x.stress)),
                h("span", { style: { marginTop: "4px" } }, x.exEn), h("span", { class: "small muted" }, x.exVi), x.why ? h("span", { class: "small faint" }, x.why) : null),
              speakBtn(x.en, { label: `Nghe ${x.en}` }));
          }));
        } catch (e) { status.textContent = "Không lấy được gợi ý: " + e.message; }
        status.classList.remove("assess-loading"); paintBtn();
      }
      addBtn.onclick = () => {
        const sel = items.filter((x) => x.checked);
        addWords(l, sel.map((x) => ({ ...x, source: "ai", aiFilled: true })), true);
        toast(`Đã thêm ${sel.length} từ vào Day ${l.day}.`); close(); done();
      };
      body.append(chips, status, list,
        h("p", { class: "callout callout-warn", style: { margin: 0 } }, "Nội dung do AI tạo — phiên âm và nghĩa nên được kiểm tra lại. AI chỉ dùng thông tin trong profile, không tự thêm thành tích hay số liệu."),
        h("div", { class: "row between" }, h("button", { class: "btn", type: "button", onclick: load }, icon("repeat", 16), "Tạo gợi ý khác"),
          h("div", { class: "row" }, h("button", { class: "btn btn-ghost", type: "button", onclick: close }, "Huỷ"), addBtn)));
      load();
      return body;
    }, { wide: true });
  }
})();
