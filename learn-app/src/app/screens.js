/* Screens */
(function () {
  const E = window.EFPD;
  const { h, icon, toast, speakBtn, vi, reveal, empty, progressBar, modal, bookmarkBtn, crumb, bubbi } = E.ui;
  const S = () => E.store.state;
  const page = (...c) => h("div", { class: "page" }, ...c);
  const head = (title, sub, actions) => h("header", { class: "page-head" }, h("div", null, h("h1", null, title), sub && h("p", { class: "muted" }, sub)), actions && h("div", { class: "row" }, actions));
  const card = (...c) => h("section", { class: "card" }, ...c);
  /* [tiêu đề bước, phút, nhãn ngắn EN, chú thích VI] */
  const STEP_META = { vocab: ["Vocabulary & Phrases", 10, "Vocabulary", "Từ vựng"], grammar: ["Grammar & Patterns", 10, "Grammar", "Ngữ pháp"], shadow: ["Listening & Shadowing", 10, "Shadowing", "Nghe & nói theo"], build: ["Sentence Building & Translation", 10, "Sentence Building", "Ghép câu"], speak: ["Speaking & Interview", 15, "Speaking", "Luyện nói"], review: ["Review & Error Notebook", 5, "Review", "Ôn tập"] };
  const RSTEP_META = { recall: ["Phrase Recall", 10, "Recall", "Ôn cụm từ"], mock: ["Mock Interview", 40, "Mock Interview", "Phỏng vấn thử"], self: ["Self-assessment", 10, "Self-check", "Tự đánh giá"] };
  E.stepMeta = (l) => (l.type === "review" ? RSTEP_META : STEP_META);
  const stepsOf = (l) => (l.type === "review" ? E.store.REVIEW_STEPS : E.store.STEPS);
  const metaOf = (l) => (l.type === "review" ? RSTEP_META : STEP_META);
  const lessonTitle = (day) => E.schedule.find((s) => s[0] === day);
  const statusOf = (id) => S().lessons[id]?.status || "todo";
  const STATUS_LABEL = { todo: "Chưa bắt đầu", doing: "Đang học", done: "Hoàn thành" };
  const speakingSeconds = () => S().speaking.reduce((a, e) => a + (e.seconds || 0), 0);
  const learnedPhrases = () => Object.values(S().srs).filter((v) => v.kind === "phrase").length;
  const fmtMin = (s) => (s < 60 ? `${s} giây` : `${Math.round(s / 60)} phút`);
  const fmtDate = (iso) => { const d = new Date(iso); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`; };

  /** Tổng số sao phát âm đã đạt (điểm gần nhất của từng từ). */
  const totalStars = () => Object.values(S().wordScores || {}).reduce((a, x) => a + (x.word ? E.ui.starCount(x.word.score) : 0), 0);
  const pills = () => h("div", { class: "pills" },
    h("span", { class: "pill", style: { background: "#ffd3c2" }, title: "Chuỗi ngày học" }, flameIcon(), `${E.store.currentStreak()} ngày`),
    h("span", { class: "pill", style: { background: "#ffe59a" }, title: "Sao phát âm từ vựng" }, starIcon(), `${totalStars()} sao`));
  function flameIcon() { const s = icon("flame", 22); s.setAttribute("fill", "#ff7a59"); s.setAttribute("stroke-width", "1.8"); return s; }
  function starIcon() { const s = icon("starFill", 22); s.style.color = "#ffc83d"; s.setAttribute("stroke-width", "1.8"); return s; }
  E.pills = pills;
  E.refreshPills = () => document.querySelectorAll(".lesson-bar .pills, .lt-foot .pills, .page-head .pills").forEach((x) => x.replaceWith(pills()));
  const weekLessons = (w) => E.schedule.filter((x) => Math.ceil(x[0] / 6) === w).map((x) => "d" + String(x[0]).padStart(2, "0"));
  /** Bước tiếp theo nên học trong buổi. */
  const nextStep = (l) => stepsOf(l).find((st) => !S().lessons[l.id]?.steps?.[st]) || stepsOf(l)[0];

  function nextLesson() {
    const doing = E.lessons.find((l) => statusOf(l.id) === "doing");
    if (doing) return doing;
    return E.lessons.find((l) => statusOf(l.id) !== "done") || null;
  }

  /* ═════════ Dashboard ═════════ */
  E.route("/", () => {
    const nl = nextLesson();
    const done = Object.values(S().lessons).filter((l) => l.status === "done").length;
    const due = E.srs.due();
    const stat = (label, value, sub, cls) => h("div", { class: "stat " + (cls || "") }, h("span", { class: "stat-label" }, label), h("strong", null, value), sub && h("span", { class: "small" }, sub));
    const noData = !S().activeDays.length;
    const curWeek = nl ? nl.week : null;
    const COLORS = ["#ffe59a", "#bfe0ff", "#bff0d8", "#ffd3c2"];
    const continueCard = () => {
      if (!nl) return h("section", { class: "card" }, h("h2", null, "Continue Learning"), empty("Đã hoàn thành mọi buổi hiện có", "Nội dung Tuần 3–8 sẽ được bổ sung. Trong lúc chờ, hãy luyện Question Bank và Mock Interview.", h("a", { class: "btn", href: "#/mock" }, "Mock Interview")));
      const st = nextStep(nl); const meta = metaOf(nl); const ls = S().lessons[nl.id];
      const doneN = stepsOf(nl).filter((x) => ls?.steps?.[x]).length;
      return h("section", { class: "card" },
        h("div", { class: "row between" }, h("h2", { style: { margin: 0 } }, "Continue Learning"), h("span", { class: "tag tag-butter" }, STATUS_LABEL[statusOf(nl.id)])),
        h("div", { class: "stack", style: { gap: "2px" } }, h("span", { class: "small faint strong" }, `Week ${nl.week} · Day ${nl.day}`), h("strong", { class: "h", style: { fontSize: "22px", lineHeight: "28px" } }, nl.title.en), h("span", { class: "small muted strong" }, vi(nl.title.vi), ` · ${doneN}/${stepsOf(nl).length} bước xong`)),
        h("div", { class: "mini-steps", style: { gridTemplateColumns: `repeat(${stepsOf(nl).length}, minmax(0, 1fr))` } }, stepsOf(nl).map((x, i) => {
          const isDone = !!ls?.steps?.[x]; const cur = x === st && !isDone;
          return h("div", { class: isDone ? "done" : cur ? "cur" : "" }, h("span", { class: "n" }, isDone ? icon("check", 18) : String(i + 1)), h("b", null, meta[x][2]), h("small", null, meta[x][3]));
        })),
        h("a", { class: "btn btn-primary btn-lg", style: { alignSelf: "flex-start" }, href: `#/lesson/${nl.id}/${st}` }, `${statusOf(nl.id) === "doing" ? "Tiếp tục" : "Bắt đầu"} · ${meta[st][2]}`, icon("arrow", 18)));
    };
    const reviewCard = () => h("section", { class: "card" }, h("h2", { style: { margin: 0 } }, "Today's Review"),
      due.length ? [h("strong", null, `${due.length} mục đến hạn ôn`), h("div", { class: "chips" }, ["phrase", "pattern", "mistake"].map((k) => { const n = due.filter((d) => d.kind === k).length; return n ? h("span", { class: "chip", style: { background: { phrase: "#bfe0ff", pattern: "#fff1b8", mistake: "#ffd3c2" }[k] } }, `${n} ${{ phrase: "cụm từ", pattern: "cấu trúc", mistake: "lỗi sai" }[k]}`) : null; })),
        h("span", { class: "small muted strong" }, "Lịch ôn 1 → 3 → 7 → 14 → 30 ngày. Bỏ lỡ một ngày không bị phạt."),
        h("a", { class: "btn btn-mint", style: { alignSelf: "flex-start" }, href: "#/review" }, "Ôn ngay")]
        : h("p", { class: "muted", style: { margin: 0 } }, Object.keys(S().srs).length ? "Không có mục nào đến hạn hôm nay." : "Chưa có mục nào trong lịch ôn. Hoàn thành bước Vocabulary của một buổi học để bắt đầu."),
      S().mistakes.length ? h("a", { class: "btn btn-ghost", style: { alignSelf: "flex-start" }, href: "#/mistakes" }, `${S().mistakes.length} lỗi trong sổ lỗi`, icon("arrow", 14)) : null);
    const started = (wk) => weekLessons(wk).some((id) => statusOf(id) !== "todo");
    const weekBtn = (w) => {
      const ids = weekLessons(w.week); const have = ids.filter((id) => E.idx.lesson(id));
      if (!have.length) return h("button", { class: "btn", type: "button", disabled: true, "aria-disabled": "true", title: "Tuần này chưa có nội dung" }, "Sắp có");
      const allDone = have.every((id) => statusOf(id) === "done");
      if (w.week === curWeek && nl) return h("a", { class: "btn btn-primary", href: `#/lesson/${nl.id}/${nextStep(nl)}` }, statusOf(nl.id) === "todo" && !started(w.week) ? "Bắt đầu học" : "Tiếp tục học", icon("arrow", 16));
      if (allDone) return h("a", { class: "btn", href: `#/roadmap#w${w.week}` }, "Xem lại");
      const first = have.find((id) => statusOf(id) !== "done") || have[0];
      return h("a", { class: "btn", href: `#/lesson/${first}` }, "Bắt đầu");
    };
    return page(
      h("header", { class: "page-head", style: { alignItems: "center" } }, h("div", null, h("h1", null, "Dashboard"), h("p", { class: "muted strong", style: { margin: 0 } }, "Tổng quan việc học hôm nay")), pills()),
      !E.store.storageOk && h("div", { class: "callout callout-error" }, "Trình duyệt đang chặn lưu dữ liệu. Tiến độ sẽ mất khi đóng trang — hãy dùng Export ở My Progress."),
      h("div", { class: "stats" },
        stat("Bài hoàn thành", `${done}/48`, `${E.lessons.length} buổi đã có nội dung`, ""),
        stat("Chuỗi ngày học", `${E.store.currentStreak()} ngày`, `Kỷ lục ${S().streak.best} ngày`, "peach"),
        stat("Cụm từ đã luyện", String(learnedPhrases()), `${S().bookmarks.length} bookmark`, "sky"),
        stat("Thời gian luyện nói", fmtMin(speakingSeconds()), `${S().speaking.length} lượt ghi âm`, "mint")),
      noData && h("p", { class: "note" }, "Mọi số liệu bắt đầu từ 0 và chỉ tăng khi bạn thực sự học."),
      h("div", { class: "dash-2" }, continueCard(), reviewCard()),
      h("section", { class: "card" }, h("div", { class: "row between", style: { paddingBottom: "8px" } }, h("h2", { style: { margin: 0 } }, "Weekly Roadmap · 8 tuần"), h("a", { href: "#/roadmap", class: "btn btn-ghost" }, "Xem tất cả", icon("arrow", 14))),
        h("div", { class: "weeks" }, E.weeks.map((w, i) => {
          const ids = weekLessons(w.week); const have = ids.filter((id) => E.idx.lesson(id));
          const d = ids.filter((id) => statusOf(id) === "done").length;
          const started = ids.some((id) => statusOf(id) !== "todo");
          return h("div", { class: "week-row" }, h("span", { class: "wk", style: { background: COLORS[i % 4] } }, `W${w.week}`),
            h("span", { class: "wk-title" }, h("b", null, w.en), h("span", { class: "small faint strong" }, vi(w.vi))),
            progressBar(d, 6, `Tuần ${w.week}`),
            h("span", { class: "small" }, `${d}/6 · ${!have.length ? "Chưa có bài" : d === 6 ? "Hoàn thành" : started ? "Đang học" : "Chưa học"}`),
            h("span", { class: "wk-act" }, weekBtn(w)));
        }))));
  });

  /* ═════════ Roadmap ═════════ */
  E.route("/roadmap", () => page(
    head("Learning Roadmap", "8 tuần · 48 buổi · 60 phút/ngày — lộ trình đề xuất, học theo thứ tự hoặc mở bài bất kỳ."),
    E.weeks.map((w) => card(h("div", { id: `w${w.week}` }),
      h("div", { class: "row between" }, h("div", null, h("p", { class: "eyebrow" }, `Week ${w.week}`), h("h2", null, w.en), h("p", null, vi(w.vi))),
        h("p", { class: "small muted wk-out" }, h("strong", null, "Đầu ra: "), w.output.vi, w.grammar && h("br"), w.grammar && `Ngữ pháp: ${w.grammar}`)),
      h("ol", { class: "day-list" }, E.schedule.filter((s) => Math.ceil(s[0] / 6) === w.week).map(([day, en, viT]) => {
        const id = "d" + String(day).padStart(2, "0"); const l = E.idx.lesson(id); const st = statusOf(id);
        return h("li", null, h("a", { class: "day " + st + (l ? "" : " locked"), href: `#/lesson/${id}` },
          h("span", { class: "day-n" }, `Day ${day}`), h("span", { class: "day-t" }, h("span", { class: "en" }, en), h("span", null, vi(viT))),
          h("span", { class: "badge badge-" + st }, l ? STATUS_LABEL[st] : "Chưa có nội dung")));
      }))))));

  /* ═════════ Lesson ═════════ */
  function stepDone(lesson, step, after) {
    const isDone = () => !!S().lessons[lesson.id]?.steps?.[step];
    const btn = h("button", { class: "btn", type: "button" });
    const paint = () => { btn.className = "btn " + (isDone() ? "btn-done" : "btn-primary"); btn.replaceChildren(icon("check", 16), isDone() ? "Đã hoàn thành bước này" : "Đánh dấu hoàn thành"); };
    E.stepDone = stepDone;
    btn.onclick = () => {
      const now = !isDone(); E.store.setStep(lesson, step, now); if (now && after) after();
      paint(); const ls = S().lessons[lesson.id];
      if (now && ls.status === "done") toast("Hoàn thành buổi học! Hẹn gặp lại ở buổi tiếp theo.");
      else if (now) toast("Đã lưu tiến độ.");
      E.rerender();
    };
    paint(); return btn;
  }

  const renderStep = {
    vocab(l) {
      return [h("p", { class: "muted" }, "Đọc to từng cụm, chú ý trọng âm (âm tiết VIẾT HOA). Mẹo: tắt tiếng Việt ở thanh trên để tự kiểm tra nghĩa."),
        h("div", { class: "vocab-grid" }, l.vocab.map((v) => h("article", { class: "vcard" },
          h("div", { class: "row between nowrap" }, h("h3", { class: "en", lang: "en" }, v.en), h("div", { class: "row nowrap" }, speakBtn(v.en), bookmarkBtn(v.id))),
          h("p", { class: "ipa" }, v.ipa, " · ", h("span", { class: "stress" }, v.stress)),
          h("p", null, vi(v.vi, "strong")),
          h("p", { class: "ex" }, h("span", { class: "en", lang: "en" }, v.ex.en), " ", speakBtn(v.ex.en, { small: true })), h("p", { class: "small" }, vi(v.ex.vi))))),
        stepDone(l, "vocab", () => l.vocab.forEach((v) => E.srs.add(v.id, "phrase")))];
    },
    grammar(l) {
      return [l.grammar.map((g) => card(h("h3", { class: "pattern en" }, g.pattern), h("p", { lang: "vi" }, g.explainVi),
        h("ul", { class: "examples" }, g.examples.map((x) => h("li", null, speakBtn(x.en, { small: true }), h("span", { class: "en" }, x.en), h("br"), vi(x.vi, "small")))),
        h("h4", null, "Lỗi thường gặp"),
        h("ul", { class: "mistakes" }, g.mistakes.map((m) => h("li", null, h("s", { class: "en wrong" }, m.wrong), " → ", h("span", { class: "en right" }, m.right), h("br"), h("span", { class: "small", lang: "vi" }, m.whyVi)))),
        h("label", { class: "field" }, h("span", null, "Đặt 2 câu của chính bạn theo cấu trúc này"),
          h("textarea", { rows: 3, lang: "en", value: S().answers["own-" + g.id]?.text || "", oninput: (e) => { S().answers["own-" + g.id] = { text: e.target.value, correct: null, at: new Date().toISOString() }; E.store.save(); } })))),
        stepDone(l, "grammar", () => l.grammar.forEach((g) => E.srs.add(g.id, "pattern")))];
    },
    shadow(l) {
      const hideT = h("label", { class: "check" }, h("input", { type: "checkbox", checked: document.body.classList.contains("hide-transcript"), onchange: (e) => document.body.classList.toggle("hide-transcript", e.target.checked) }), h("span", null, "Ẩn transcript"));
      return [h("p", { class: "muted" }, "Nghe → nói theo cùng lúc (shadowing) → ghi âm → nghe lại và so sánh. Bắt đầu ở 0.75x, tăng dần lên 1x."),
        h("div", { class: "row toolbar" }, E.rateControl(), hideT, E.shadowly.link(l.shadowing.map((s) => s.en).join(" "), "Luyện cả đoạn & chấm phát âm trong Shadowly")),
        !E.speech.ttsSupported && h("div", { class: "callout callout-error" }, "Trình duyệt không hỗ trợ đọc mẫu. Hãy dùng Shadowly để nghe giọng mẫu."),
        h("div", { class: "shadow-list" }, l.shadowing.map((s, i) => E.shadowLine(s, `${l.id}:sh${i}`))),
        stepDone(l, "shadow")];
    },
    build(l) {
      return [h("h3", null, "Sentence Building"), h("div", { class: "ex-list" }, l.building.map((b, i) => h("div", { class: "ex-wrap" }, h("span", { class: "ex-n" }, i + 1), E.exercise(b, l.id)))),
        h("h3", null, "Translation Việt → Anh"), h("p", { class: "muted small" }, "Tự nói/gõ trước rồi mới xem đáp án. Basic = dễ nói; Advanced = tự nhiên, chuyên nghiệp hơn."),
        h("div", { class: "ex-list" }, l.translation.map((t) => E.translationItem(t))),
        stepDone(l, "build")];
    },
    speak(l) {
      const sp = l.speaking; let mode = "guided";
      const box = h("div");
      const guide = () => h("div", { class: "guide" },
        h("div", null, h("h4", null, "Talking points"), h("ul", null, sp.points.map((p) => h("li", null, h("span", { class: "en" }, p.en), " ", vi("— " + p.vi, "small"))))),
        h("div", null, h("h4", null, "Cấu trúc"), h("ol", null, sp.structure.map((s) => h("li", { class: "en" }, s))),
          h("h4", null, "Cụm từ nên dùng"), h("div", { class: "chips" }, sp.phrases.map((p) => h("span", { class: "chip en" }, p)))),
        sp.variants?.length && h("div", null, h("h4", null, "Cách hỏi khác"), h("ul", null, sp.variants.map((v) => h("li", null, speakBtn(v, { small: true }), h("span", { class: "en" }, v))))),
        sp.projects?.length && h("div", null, h("h4", null, "Dự án gợi ý"), h("div", { class: "chips" }, sp.projects.map((p) => h("a", { class: "chip", href: "#/portfolio" }, E.idx.project(p).name)))));
      const paint = () => {
        box.querySelector(".speak-panel")?.cleanup?.();
        box.replaceChildren(E.speakingPanel({ ref: l.id + ":speak", question: sp.question, seconds: sp.seconds, mode, guide: mode === "guided" ? guide() : null, sample: { basic: sp.sampleBasic, advanced: sp.sampleAdvanced }, followUps: sp.followUps, autoAsk: mode === "interview", hideQuestion: mode === "interview" }));
      };
      const seg = h("div", { class: "seg", role: "group", "aria-label": "Chế độ luyện nói" }, [["guided", "Guided"], ["independent", "Independent"], ["interview", "Interview Mode"]].map(([k, lb]) => h("button", { type: "button", "aria-pressed": String(k === mode), onclick: (e) => { mode = k; seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false")); e.currentTarget.setAttribute("aria-pressed", "true"); paint(); } }, lb)));
      paint();
      return [h("p", { class: "muted" }, "Luồng: nghe câu hỏi → tự trả lời & ghi âm → xem transcript → tự đánh giá → xem đáp án mẫu → nói lại → follow-up."),
        h("div", { class: "row" }, seg, h("span", { class: "small muted" }, "Guided: có gợi ý · Independent: chỉ câu hỏi · Interview: chỉ nghe, có follow-up")), box, stepDone(l, "speak")];
    },
    review(l) {
      const mine = S().mistakes.filter((m) => m.source && m.source.startsWith(l.id));
      const notes = h("textarea", { rows: 3, value: S().answers["note-" + l.id]?.text || "", placeholder: "Hôm nay mình đã nói tốt điều gì? Lỗi nào lặp lại? Ngày mai cần chú ý gì?", oninput: (e) => { S().answers["note-" + l.id] = { text: e.target.value, at: new Date().toISOString() }; E.store.save(); } });
      return [card(h("h3", null, "Tự kiểm tra cụm từ (che nghĩa, tự nhớ)"),
          h("ul", { class: "recall" }, E.idx.vocabOf(l).map((v) => h("li", null, h("span", { class: "en" }, v.en), " ", speakBtn(v.en, { small: true }), reveal("Nghĩa", () => h("span", null, v.vi)))))),
        card(h("div", { class: "row between" }, h("h3", null, "Sổ lỗi của buổi này"), h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.openMistakeForm({ source: l.id }, E.rerender) }, icon("plus", 14), "Thêm lỗi")),
          mine.length ? h("ul", { class: "mistake-mini" }, mine.map((m) => h("li", null, h("s", { class: "en" }, m.original), " → ", h("span", { class: "en" }, m.corrected)))) : h("p", { class: "muted small" }, "Chưa có lỗi nào được ghi trong buổi này. Chọn 1–3 lỗi quan trọng nhất từ phần Speaking hoặc bài tập.")),
        h("label", { class: "field" }, h("span", null, "Ghi chú cuối buổi"), notes),
        stepDone(l, "review")];
    },
    /* Review lessons */
    recall(l) {
      const phrases = l.reviewFrom.flatMap((id) => E.idx.lesson(id)?.vocab || []);
      return [h("p", { class: "muted" }, "Che nghĩa, nhìn cụm tiếng Anh, tự đặt 1 câu về bản thân rồi mới mở nghĩa."),
        h("ul", { class: "recall" }, phrases.map((v) => h("li", null, h("span", { class: "en" }, v.en), " ", speakBtn(v.en, { small: true }), reveal("Nghĩa", () => h("span", null, v.vi, " — ", h("span", { class: "en small" }, v.ex.en)))))),
        stepDone(l, "recall", () => phrases.forEach((v) => E.srs.add(v.id, "phrase")))];
    },
    mock(l) {
      return [card(h("h3", null, "Cụm từ giúp câu giờ & làm rõ"), h("div", { class: "chips" }, l.prepPhrases.map((p) => h("span", { class: "chip en" }, p, " ", speakBtn(p, { small: true }))))),
        h("p", { class: "muted" }, "Interviewer sẽ đọc câu hỏi (mặc định chỉ nghe). Trả lời không nhìn ghi chú, sau đó bấm follow-up để luyện phản xạ."),
        E.interviewRunner({ title: l.title.en, steps: l.interview, ref: l.id + ":mock" }), stepDone(l, "mock")];
    },
    self(l) {
      return [E.rubricForm({ label: `Day ${l.day} – ${l.title.en}`, week: l.week, checklist: l.checklist, onSaved: () => { E.store.setStep(l, "self", true); E.rerender(); } }),
        S().lessons[l.id]?.steps?.self && h("p", { class: "callout" }, "✓ Đã lưu tự đánh giá cho buổi này.")];
    },
  };

  function lessonPage({ id, step }) {
    const l = E.idx.lesson(id);
    const day = parseInt(id.slice(1), 10); const sch = lessonTitle(day);
    if (!sch) return page(empty("Không tìm thấy buổi học", null, h("a", { class: "btn", href: "#/roadmap" }, "Về Roadmap")));
    const nav = h("div", { class: "row between lesson-nav" },
      day > 1 ? h("a", { class: "btn btn-ghost btn-sm", href: `#/lesson/d${String(day - 1).padStart(2, "0")}` }, icon("back", 14), `Day ${day - 1}`) : h("span"),
      day < 48 ? h("a", { class: "btn btn-ghost btn-sm", href: `#/lesson/d${String(day + 1).padStart(2, "0")}` }, `Day ${day + 1}`, icon("arrow", 14)) : h("span"));
    if (!l) {
      const w = E.weeks[Math.ceil(day / 6) - 1];
      return page(crumb([["Home", "#/"], [`Week ${Math.ceil(day / 6)} · Day ${day}: ${sch[1]}`, null]]), nav, head(`Day ${day} · ${sch[1]}`, sch[2]),
        h("div", { class: "callout" }, h("div", null, h("strong", null, "Buổi này chưa có nội dung."), h("p", { class: "small" }, `Theo kế hoạch, nội dung Tuần 3–8 được viết sau khi bạn duyệt chất lượng Tuần 1–2. Chủ đề tuần: ${w.en} — đầu ra: ${w.output.vi}`))),
        h("div", { class: "row" }, h("a", { class: "btn", href: "#/questions" }, "Luyện Question Bank"), h("a", { class: "btn btn-ghost", href: "#/mock" }, "Mock Interview")));
    }
    const steps = stepsOf(l); const meta = metaOf(l);
    const cur = steps.includes(step) ? step : steps.find((s) => !S().lessons[l.id]?.steps?.[s]) || steps[0];
    const ls = S().lessons[l.id];
    const idx = steps.indexOf(cur);
    const ctx = { next: steps[idx + 1] || null, nextLabel: steps[idx + 1] ? meta[steps[idx + 1]][2] : null, goNext: () => E.go(steps[idx + 1] ? `#/lesson/${l.id}/${steps[idx + 1]}` : "#/") };
    const custom = cur === "vocab" && E.vocabStep ? E.vocabStep(l, ctx) : cur === "grammar" && E.grammarStep ? E.grammarStep(l, ctx) : null;
    return page(
      // Hàng 1 (mockup 4.2.1): breadcrumb + chuỗi ngày/sao — được router chuyển lên thanh trên cùng (cạnh nút menu, VI).
      h("div", { class: "lesson-bar", "data-topbar": "" },
        h("div", { class: "crumb-full" }, crumb([["Home", "#/"], [`Week ${l.week} · Day ${l.day}: ${l.title.en}`, `#/lesson/${l.id}/${steps[0]}`], [meta[cur][0], null]])),
        h("div", { class: "crumb-m" }, crumb([["Home", "#/"], [`Day ${l.day} · ${meta[cur][2]}`, null]])),
        pills()),
      // Hàng 2: logo Bubbi + tiêu đề + 6 bước dạng chip (VI ở tooltip).
      h("header", { class: "lesson-top2" },
        h("a", { href: "#/", class: "lt-logo", "aria-label": "Về trang chủ" }, bubbi(40, 36)),
        h("h1", null, `Day ${l.day} · ${l.title.en}`),
        h("nav", { class: "stepchips", "aria-label": "Các bước buổi học" }, steps.map((x, i) => {
          const isDone = !!ls?.steps?.[x];
          return h("a", { href: `#/lesson/${l.id}/${x}`, class: isDone ? "done" : "", title: meta[x][3], "aria-current": x === cur ? "step" : null, "aria-label": `Bước ${i + 1}: ${meta[x][2]} (${meta[x][3]})${isDone ? " – đã xong" : ""}` },
            h("span", { class: "n" }, isDone && x !== cur ? icon("check", 12) : String(i + 1)),
            h("span", { class: "cl" }, meta[x][2]));
        })),
        h("div", { class: "lt-foot" }, // chỉ hiện trên mobile
          h("p", { class: "stepmap-cur" }, `Step ${idx + 1} / ${steps.length} · ${meta[cur][2]} `, h("span", { class: "small muted vi" }, meta[cur][3])), pills())),
      custom || h("section", { class: "step-body" }, h("h2", null, meta[cur][0]), renderStep[cur](l)),
      h("div", { class: "row between lesson-nav" },
        idx > 0 ? h("a", { class: "btn", href: `#/lesson/${l.id}/${steps[idx - 1]}` }, icon("back", 16), meta[steps[idx - 1]][2]) : (day > 1 ? h("a", { class: "btn btn-ghost", href: `#/lesson/d${String(day - 1).padStart(2, "0")}` }, icon("back", 16), `Day ${day - 1}`) : h("span")),
        custom ? h("span") : idx < steps.length - 1 ? h("a", { class: "btn", href: `#/lesson/${l.id}/${steps[idx + 1]}` }, meta[steps[idx + 1]][2], icon("arrow", 16)) : (day < 48 ? h("a", { class: "btn", href: `#/lesson/d${String(day + 1).padStart(2, "0")}` }, `Day ${day + 1}`, icon("arrow", 16)) : h("a", { class: "btn", href: "#/" }, "Về Dashboard"))));
  }
  E.route("/lesson/:id", lessonPage);
  E.route("/lesson/:id/:step", lessonPage);

  /* ═════════ SRS review session ═════════ */
  E.route("/review", () => {
    const queue = E.srs.due().map((d) => d.id); let pos = 0; let reviewed = 0; let dir = "en";
    const box = h("div");
    const front = (id) => {
      const it = S().srs[id];
      if (it.kind === "phrase") { const p = E.idx.phrase(id); if (!p) return null; return { kind: "Cụm từ", q: dir === "en" ? h("p", { class: "flash-q en" }, p.en, " ", speakBtn(p.en)) : h("p", { class: "flash-q", lang: "vi" }, p.vi), hint: dir === "en" ? "Nghĩa là gì? Đặt 1 câu với cụm này." : "Nói cụm tiếng Anh tương ứng thành tiếng.", a: () => h("div", null, dir === "vi" && h("p", { class: "en big" }, p.en, " ", speakBtn(p.en)), h("p", null, p.vi), h("p", { class: "ipa" }, p.ipa, " · ", p.stress), h("p", { class: "en small" }, p.ex.en)) }; }
      if (it.kind === "pattern") { const g = E.idx.pattern(id); if (!g) return null; return { kind: "Cấu trúc", q: h("p", { class: "flash-q en" }, g.pattern), hint: "Nói 1 câu về bản thân theo cấu trúc này.", a: () => h("div", null, h("p", { lang: "vi" }, g.explainVi), g.examples.slice(0, 2).map((x) => h("p", { class: "en" }, x.en, " ", speakBtn(x.en, { small: true })))) }; }
      if (it.kind === "mistake") { const m = S().mistakes.find((x) => x.id === id); if (!m) return null; return { kind: "Lỗi sai", q: h("p", { class: "flash-q en" }, m.original), hint: "Nói lại câu này cho đúng.", a: () => h("div", null, h("p", { class: "en big" }, m.corrected, " ", speakBtn(m.corrected)), m.explainVi && h("p", { lang: "vi" }, m.explainVi), m.pattern && h("p", { class: "en small" }, m.pattern)) }; }
      return null;
    };
    function show() {
      while (pos < queue.length && !S().srs[queue[pos]]) pos++;
      if (pos >= queue.length) { box.replaceChildren(empty(queue.length ? "Xong phần ôn hôm nay!" : "Không có mục nào đến hạn", queue.length ? `Bạn đã ôn ${reviewed} lượt.` : "Học thêm bài mới hoặc ghi lỗi vào sổ để có nội dung ôn.", h("a", { class: "btn", href: "#/" }, "Về Dashboard"))); return; }
      const id = queue[pos]; const f = front(id);
      if (!f) { E.srs.remove(id); pos++; show(); return; }
      const ans = h("div", { class: "flash-a", hidden: true }, f.a());
      const grades = h("div", { class: "grades", hidden: true }, [["again", "Again"], ["hard", "Hard"], ["good", "Good"], ["easy", "Easy"]].map(([g, lb]) => h("button", { class: "btn grade-" + g, type: "button", onclick: () => { E.srs.rate(id, g); reviewed++; if (g === "again") queue.push(id); pos++; show(); } }, h("strong", null, lb), h("span", { class: "small" }, E.srs.nextLabel(id, g)))));
      const showBtn = h("button", { class: "btn btn-primary", type: "button", onclick: () => { ans.hidden = false; grades.hidden = false; showBtn.remove(); grades.querySelector("button").focus(); } }, "Hiện đáp án");
      box.replaceChildren(h("div", { class: "flash" }, h("div", { class: "row between" }, h("span", { class: "eyebrow" }, f.kind), h("span", { class: "small muted" }, `${pos + 1}/${queue.length}`)), f.q, h("p", { class: "small muted" }, f.hint), showBtn, ans, grades));
    }
    const dirSeg = h("div", { class: "seg", role: "group", "aria-label": "Chiều ôn cụm từ" }, [["en", "EN → VI"], ["vi", "VI → EN (nói)"]].map(([k, lb]) => h("button", { type: "button", "aria-pressed": String(k === dir), onclick: (e) => { dir = k; dirSeg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget))); show(); } }, lb)));
    show();
    return page(head("Ôn tập hôm nay", "Spaced repetition: 1 → 3 → 7 → 14 → 30 → 60 ngày. Again = ôn lại ngay; bỏ lỡ một ngày không bị phạt.", dirSeg), box);
  });

  /* ═════════ Vocabulary ═════════ */
  E.route("/vocab", () => {
    const f = { q: "", week: "all", only: "all" };
    const list = h("div", { class: "vocab-grid" }); const count = h("p", { class: "small muted" });
    const paint = () => {
      const items = E.idx.allPhrases().filter((p) => (f.week === "all" || String(p.lesson.week) === f.week) && (f.only === "all" || (f.only === "bm" ? S().bookmarks.includes(p.id) : f.only === "learned" ? S().srs[p.id] : !S().srs[p.id])) && (!f.q || (p.en + " " + p.vi).toLowerCase().includes(f.q.toLowerCase())));
      count.textContent = `${items.length} cụm từ`;
      list.replaceChildren(...(items.length ? items.map((v) => { const it = S().srs[v.id]; return h("article", { class: "vcard" },
        h("div", { class: "row between nowrap" }, h("h3", { class: "en" }, v.en), h("div", { class: "row nowrap" }, speakBtn(v.en), bookmarkBtn(v.id))),
        h("p", { class: "ipa" }, v.ipa, " · ", h("span", { class: "stress" }, v.stress)), h("p", null, vi(v.vi, "strong")),
        h("p", { class: "ex en" }, v.ex.en), h("p", { class: "small" }, vi(v.ex.vi)),
        h("div", { class: "row between" }, h("a", { class: "small", href: `#/lesson/${v.lesson.id}` }, `Day ${v.lesson.day}`),
          it ? h("span", { class: "small muted" }, `Ôn tiếp: ${it.due <= E.util.today() ? "hôm nay" : it.due.split("-").reverse().slice(0, 2).join("/")}`) : h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => { E.srs.add(v.id, "phrase"); toast("Đã thêm vào lịch ôn."); paint(); } }, icon("plus", 14), "Lịch ôn"))); }) : [empty("Không có cụm từ phù hợp bộ lọc")]));
    };
    const flash = () => {
      const items = E.idx.allPhrases().filter((p) => (f.week === "all" || String(p.lesson.week) === f.week) && (f.only !== "bm" || S().bookmarks.includes(p.id)));
      if (!items.length) return toast("Không có cụm từ để luyện.", "error");
      modal("Flashcards", () => { let i = 0, flipped = false; const b = h("div", { class: "flash" });
        const r = () => { const p = items[i]; b.replaceChildren(h("span", { class: "small muted" }, `${i + 1}/${items.length}`), h("p", { class: "flash-q en" }, p.en, " ", speakBtn(p.en)), flipped ? h("div", null, h("p", null, p.vi), h("p", { class: "ipa" }, p.ipa), h("p", { class: "en small" }, p.ex.en)) : h("p", { class: "small muted" }, "Tự nhớ nghĩa và đặt 1 câu, rồi lật thẻ."),
          h("div", { class: "row" }, h("button", { class: "btn btn-ghost", type: "button", disabled: i === 0, onclick: () => { i--; flipped = false; r(); } }, "Trước"), h("button", { class: "btn", type: "button", onclick: () => { flipped = !flipped; r(); } }, flipped ? "Úp thẻ" : "Lật thẻ"), h("button", { class: "btn btn-primary", type: "button", disabled: i === items.length - 1, onclick: () => { i++; flipped = false; r(); } }, "Tiếp"))); };
        r(); return b; });
    };
    paint();
    return page(head("Vocabulary Library", "Cụm từ theo ngữ cảnh chuyên môn. Bookmark để ôn riêng; cụm từ được thêm vào lịch ôn khi bạn hoàn thành bước Vocabulary.", h("button", { class: "btn", type: "button", onclick: flash }, "Flashcards")),
      h("div", { class: "row toolbar" },
        h("input", { type: "search", placeholder: "Tìm cụm từ…", "aria-label": "Tìm cụm từ", oninput: (e) => { f.q = e.target.value; paint(); } }),
        h("select", { "aria-label": "Lọc theo tuần", onchange: (e) => { f.week = e.target.value; paint(); } }, h("option", { value: "all" }, "Tất cả tuần"), [...new Set(E.lessons.map((l) => l.week))].map((w) => h("option", { value: String(w) }, `Week ${w}`))),
        h("select", { "aria-label": "Lọc", onchange: (e) => { f.only = e.target.value; paint(); } }, h("option", { value: "all" }, "Tất cả"), h("option", { value: "bm" }, "Đã bookmark"), h("option", { value: "learned" }, "Trong lịch ôn"), h("option", { value: "new" }, "Chưa học")),
        count), list);
  });

  /* ═════════ Grammar ═════════ */
  E.route("/grammar", () => page(head("Grammar & Sentence Patterns", "Cấu trúc ứng dụng trong phỏng vấn — mỗi cấu trúc có ví dụ, lỗi thường gặp và bài tập trong buổi học."),
    E.idx.allPatterns().map((g) => card(h("div", { class: "row between" }, h("h3", { class: "pattern en" }, g.pattern), h("a", { class: "small", href: `#/lesson/${g.lesson.id}/grammar` }, `Day ${g.lesson.day} · luyện tập`)),
      h("p", { lang: "vi" }, g.explainVi),
      h("ul", { class: "examples" }, g.examples.map((x) => h("li", null, speakBtn(x.en, { small: true }), h("span", { class: "en" }, x.en), " ", vi("— " + x.vi, "small")))),
      h("ul", { class: "mistakes" }, g.mistakes.map((m) => h("li", null, h("s", { class: "en wrong" }, m.wrong), " → ", h("span", { class: "en right" }, m.right), " ", h("span", { class: "small muted", lang: "vi" }, m.whyVi))))))));

  /* ═════════ Speaking Lab ═════════ */
  E.route("/speaking", () => {
    let src = "custom"; const area = h("div"); let custom = S().answers["lab-text"]?.text || "";
    const paintLines = (lines) => area.replaceChildren(...(lines.length ? [h("div", { class: "row" }, E.shadowly.link(lines.map((x) => x.en).join(" "), "Mở cả đoạn trong Shadowly")), h("div", { class: "shadow-list" }, lines.map((ln, i) => E.shadowLine(ln, `lab:${src}:${i}`)))] : [h("p", { class: "muted small" }, "Chưa có câu nào.")]));
    const ta = h("textarea", { rows: 4, lang: "en", value: custom, placeholder: "Dán đoạn tiếng Anh bạn muốn luyện (vd: câu trả lời phỏng vấn của chính bạn)…", oninput: (e) => { custom = e.target.value; S().answers["lab-text"] = { text: custom }; E.store.save(); } });
    const sel = h("select", { "aria-label": "Nguồn câu", onchange: (e) => { src = e.target.value; if (src === "custom") { ta.hidden = false; build.hidden = false; paintLines(E.text.splitSentences(custom).map((en) => ({ en }))); } else { ta.hidden = true; build.hidden = true; paintLines(E.idx.lesson(src).shadowing); } } },
      h("option", { value: "custom" }, "Đoạn văn của tôi"), E.lessons.filter((l) => l.shadowing).map((l) => h("option", { value: l.id }, `Day ${l.day} · ${l.title.en}`)));
    const build = h("button", { class: "btn btn-sm", type: "button", onclick: () => paintLines(E.text.splitSentences(custom).map((en) => ({ en }))) }, "Tách câu để luyện");
    paintLines(E.text.splitSentences(custom).map((en) => ({ en })));
    const recList = h("div");
    const paintRecs = () => { const recs = [...E.recordings.entries()]; recList.replaceChildren(...(recs.length ? [h("ul", { class: "rec-list" }, recs.map(([k, r]) => h("li", null, h("span", { class: "small" }, k), E.boostAudio(h("audio", { controls: true, src: r.url }), r), h("button", { class: "icon-btn sm", type: "button", "aria-label": "Xoá bản ghi", onclick: () => { URL.revokeObjectURL(r.url); E.recordings.delete(k); paintRecs(); } }, icon("trash", 14))))), h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => { E.recordings.forEach((r) => URL.revokeObjectURL(r.url)); E.recordings.clear(); paintRecs(); } }, "Xoá tất cả bản ghi")] : [h("p", { class: "muted small" }, "Chưa có bản ghi trong phiên này.")])); };
    paintRecs();
    const st = (ok, label) => h("li", null, ok ? "✅ " : "⚠️ ", label);
    return page(head("Speaking Lab", "Shadowing tự do, thu âm và nghe lại. Chấm phát âm chi tiết bằng Shadowly."),
      card(h("h2", null, "Shadowing"), h("div", { class: "row toolbar" }, sel, E.rateControl(), h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => document.body.classList.toggle("hide-transcript", e.target.checked) }), h("span", null, "Ẩn transcript"))), ta, build, area),
      card(h("h2", null, "Bản ghi trong phiên"), h("p", { class: "small muted" }, "Bản ghi chỉ giữ trong bộ nhớ trình duyệt đến khi tải lại trang, không gửi đi đâu và không lưu vào localStorage."), recList),
      card(h("h2", null, "Thiết bị & trình duyệt"), h("ul", { class: "plain" },
        st(E.speech.ttsSupported, `Đọc mẫu (Text-to-Speech) — ${E.speech.voices().length} giọng tiếng Anh`),
        st(E.speech.recordSupported, "Ghi âm (MediaRecorder) — cần cấp quyền micro"),
        st(E.speech.sttSupported, "Speech-to-text (Web Speech API, Chrome/Edge; âm thanh do trình duyệt gửi tới dịch vụ nhận dạng của hãng)"),
        st(E.backend.ok, E.backend.ok ? `Chấm phát âm & giọng Azure qua Shadowly — đăng nhập: ${E.backend.user.name || E.backend.user.email || "đã đăng nhập"}. Bản ghi được gửi tới server Shadowly (Azure/OpenAI) để chấm, không lưu lại.` : "Chấm phát âm — chỉ có khi mở app trong Shadowly và đã đăng nhập")),
        E.inFrame && h("p", { class: "callout callout-error" }, "Bạn đang mở app qua link claude.ai: khung bảo mật chặn micro nên không thu âm / speech-to-text được. Vẫn dùng được đọc mẫu, bài tập, nhập transcript tay. Để luyện nói đầy đủ, mở file index.html trên máy bằng Chrome/Edge."),
        h("p", { class: "small muted" }, "Chấm phát âm và nhận xét AI chạy trong Shadowly (backend riêng của bạn). URL cấu hình ở Settings.")));
  });

  /* ═════════ Question Bank ═════════ */
  E.route("/questions", () => {
    const f = { cat: "all", q: "", bm: false };
    const list = h("div", { class: "qlist" });
    const practice = (q) => modal("Luyện trả lời", () => E.speakingPanel({ ref: q.id, question: { en: q.en, vi: q.vi }, seconds: [45, 120], mode: "independent",
      guide: h("div", { class: "guide" }, h("div", null, h("h4", null, "Cấu trúc"), h("ol", null, q.structure.map((s) => h("li", { class: "en" }, s)))), h("div", null, h("h4", null, "Cụm từ"), h("div", { class: "chips" }, q.phrases.map((p) => h("span", { class: "chip en" }, p))))),
      sample: { basic: q.basic, advanced: q.advanced }, followUps: q.followUps, autoAsk: true }));
    const paint = () => {
      const items = E.questions.filter((q) => (f.cat === "all" || q.cat === f.cat) && (!f.bm || S().bookmarks.includes(q.id)) && (!f.q || (q.en + q.vi + q.variants.join(" ")).toLowerCase().includes(f.q.toLowerCase())));
      list.replaceChildren(...(items.length ? items.map((q) => h("details", { class: "qitem" },
        h("summary", null, h("span", { class: "en" }, q.en), h("span", { class: "small muted" }, (S().questionsPracticed[q.id] ? `Đã luyện ${S().questionsPracticed[q.id]} lần` : "Chưa luyện"))),
        h("div", { class: "qbody" },
          h("p", null, vi(q.vi)), h("div", { class: "row" }, speakBtn(q.en, { label: "Nghe câu hỏi" }), bookmarkBtn(q.id), h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: () => practice(q) }, icon("mic", 14), "Luyện câu này")),
          h("p", { class: "small" }, h("strong", null, "Interviewer muốn biết: "), q.purposeVi),
          h("h4", null, "Cách hỏi khác"), h("ul", null, q.variants.map((v) => h("li", null, speakBtn(v, { small: true }), h("span", { class: "en" }, v)))),
          h("h4", null, "Cấu trúc trả lời"), h("p", { class: "en" }, q.structure.join(" → ")),
          h("div", { class: "chips" }, q.phrases.map((p) => h("span", { class: "chip en" }, p))),
          q.projects.length ? h("p", { class: "small" }, h("strong", null, "Case study phù hợp: "), q.projects.map((p) => E.idx.project(p).name).join(", ")) : null,
          q.lessons?.length ? h("p", { class: "small" }, h("strong", null, "Bài liên quan: "), q.lessons.map((id) => h("a", { href: `#/lesson/${id}`, class: "chip" }, "Day " + parseInt(id.slice(1), 10)))) : null,
          reveal("Xem câu trả lời mẫu", () => h("div", { class: "answers" }, h("div", { class: "ans" }, h("span", { class: "tag" }, "Basic"), h("p", { class: "en" }, q.basic), speakBtn(q.basic, { small: true })), h("div", { class: "ans" }, h("span", { class: "tag tag-alt" }, "Advanced"), h("p", { class: "en" }, q.advanced), speakBtn(q.advanced, { small: true })))),
          q.followUps.length ? h("div", null, h("h4", null, "Follow-up"), h("ul", null, q.followUps.map((x) => h("li", null, speakBtn(x, { small: true }), h("span", { class: "en" }, x))))) : null))) : [empty("Không có câu hỏi phù hợp")]));
    };
    paint();
    const practiced = Object.keys(S().questionsPracticed).length;
    return page(head("Interview Question Bank", `${E.questions.length}/100 câu đã có nội dung · đã luyện ${practiced} câu. Các nhóm còn lại sẽ được bổ sung cùng nội dung Tuần 3–8.`),
      h("div", { class: "row toolbar" }, h("input", { type: "search", placeholder: "Tìm câu hỏi…", "aria-label": "Tìm câu hỏi", oninput: (e) => { f.q = e.target.value; paint(); } }),
        h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => { f.bm = e.target.checked; paint(); } }), h("span", null, "Chỉ bookmark"))),
      h("div", { class: "chips cat-chips", role: "group", "aria-label": "Nhóm câu hỏi" }, [{ id: "all", vi: "Tất cả" }, ...E.questionCategories].map((c) => {
        const n = c.id === "all" ? E.questions.length : E.questions.filter((q) => q.cat === c.id).length;
        return h("button", { type: "button", class: "chip" + (f.cat === c.id ? " chip-on" : ""), "aria-pressed": String(f.cat === c.id), onclick: (e) => { f.cat = c.id; e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => { b.classList.toggle("chip-on", b === e.currentTarget); b.setAttribute("aria-pressed", String(b === e.currentTarget)); }); paint(); } }, `${c.vi} ${c.target ? `${n}/${c.target}` : n}`);
      })), list);
  });

  /* ═════════ Portfolio ═════════ */
  const CS_FIELDS = [["overview", "Project overview"], ["role", "My role"], ["problem", "Problem"], ["constraints", "Constraints"], ["process", "Design process"], ["decisions", "Key decisions"], ["solution", "Solution"], ["outcome", "Outcome (ghi rõ: đã đạt hay mục tiêu dự kiến)"], ["lessons", "Lessons learned"]];
  E.route("/portfolio", () => {
    const p = { ...E.store.profile() };
    const fld = (k, label, multi) => h("label", { class: "field" }, h("span", null, label), (multi ? h("textarea", { rows: 2, value: Array.isArray(p[k]) ? p[k].join(", ") : p[k] || "", oninput: (e) => (p[k] = Array.isArray(E.defaultProfile[k]) ? e.target.value.split(",").map((x) => x.trim()).filter(Boolean) : e.target.value) }) : h("input", { value: p[k] || "", oninput: (e) => (p[k] = e.target.value) })));
    const form = h("form", { class: "grid-2 profile-form", onsubmit: (e) => { e.preventDefault(); S().profile = p; E.store.save(); toast("Đã lưu profile."); } },
      fld("name", "Tên"), fld("role", "Vai trò"), fld("years", "Số năm kinh nghiệm"), fld("education", "Học vấn"), fld("previousRole", "Vai trò trước đây"), fld("goal", "Mục tiêu / vị trí ứng tuyển"),
      fld("industries", "Lĩnh vực (phân tách bằng dấu phẩy)", true), fld("strengths", "Điểm mạnh", true), fld("experience", "Kinh nghiệm", true), fld("designSystem", "Design System & AI", true), fld("achievements", "Thành tựu (chỉ ghi điều đã xác nhận)", true), fld("notes", "Ghi chú", true),
      h("div", { class: "row end span-2" }, h("button", { class: "btn btn-primary", type: "submit" }, "Lưu profile")));
    const projCard = (pr) => {
      const notes = (S().portfolio[pr.id] ||= {});
      const tell = () => modal(`Kể case study: ${pr.name}`, () => E.speakingPanel({ ref: "cs:" + pr.id, question: { en: `Can you walk me through the ${pr.name} project?`, vi: "Trình bày case study dự án này." }, seconds: [180, 600], mode: "guided",
        guide: h("div", { class: "guide" }, h("div", null, h("h4", null, "Ghi chú của bạn (chỉ ý chính — đừng đọc)"), h("ul", null, CS_FIELDS.map(([k, lb]) => h("li", null, h("strong", null, lb.split(" (")[0] + ": "), notes[k] ? notes[k].split("\n")[0].slice(0, 120) : h("span", { class: "muted" }, "(chưa điền)"))))),
          h("div", null, h("h4", null, "Cụm từ hữu ích"), h("div", { class: "chips" }, ["The goal of the project was to…", "My role was…", "The main challenge was…", "I decided to… because…", "Instead of + V-ing, we…", "This helped us + V", "If I did it again, I would…"].map((x) => h("span", { class: "chip en" }, x))))),
        followUps: ["What was the hardest decision?", "What would you do differently?", "How did you measure success?", "How did you work with developers on this project?"] }));
      return card(h("div", { class: "row between" }, h("div", null, h("h3", null, pr.name), h("p", null, vi(pr.vi))), h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: tell }, icon("mic", 14), "Luyện kể case study")),
        h("p", { class: "en" }, pr.summary.en), h("p", { class: "small" }, vi(pr.summary.vi)),
        h("div", { class: "chips" }, pr.topics.map((t) => h("span", { class: "chip" }, t))),
        pr.keyDecision && h("p", { class: "small" }, h("strong", null, "Key decision: "), h("span", { class: "en" }, pr.keyDecision.en)),
        reveal("Ghi chú case study (9 phần)", () => h("div", { class: "cs-fields" }, CS_FIELDS.map(([k, lb]) => h("label", { class: "field" }, h("span", null, lb), h("textarea", { rows: 2, lang: "en", value: notes[k] || "", placeholder: "Gạch đầu dòng bằng tiếng Anh đơn giản…", oninput: (e) => { notes[k] = e.target.value; E.store.save(); } }))))));
    };
    return page(head("My Portfolio", "Profile và thư viện dự án dùng để cá nhân hoá câu trả lời. Không thêm thành tích hay số liệu chưa xác nhận."),
      card(h("h2", null, "Professional Profile"), form),
      card(h("h2", null, "Gợi ý chọn case study theo câu hỏi"), h("ul", { class: "plain" },
        [["Challenging project", "attendance"], ["Design decisions (tách UI ca cố định & linh hoạt)", "attendance"], ["Market research", "soban"], ["AI workflow", "housenow"], ["Biggest achievement", "soban"], ["Success metrics", "dashboard"]].map(([q, id]) => h("li", null, h("span", { class: "en" }, q), " → ", h("strong", null, E.idx.project(id).name))))),
      h("h2", { class: "section-title" }, "Project Library"), E.projects.map(projCard));
  });

  /* ═════════ Mock Interview ═════════ */
  E.route("/mock", () => {
    const box = h("div");
    const start = (title, steps, ref) => { box.replaceChildren(E.interviewRunner({ title, steps, ref })); box.scrollIntoView({ behavior: "smooth" }); };
    const reviews = E.lessons.filter((l) => l.type === "review");
    const cats = new Set(); let n = 5;
    const custom = () => {
      const pool = E.questions.filter((q) => !cats.size || cats.has(q.cat));
      if (!pool.length) return toast("Chưa có câu hỏi trong nhóm đã chọn.", "error");
      const pick = E.util.seededShuffle(pool, String(Date.now())).slice(0, n).map((q) => ({ en: q.en, vi: q.vi, followUps: q.followUps }));
      start("Mock tuỳ chọn", pick, "mock:custom");
    };
    return page(head("Mock Interview", "Interviewer đọc câu hỏi, bạn trả lời không nhìn tài liệu, có follow-up. Truy cập bất kỳ lúc nào khi sắp phỏng vấn."),
      h("div", { class: "grid-2" },
        reviews.map((l) => card(h("p", { class: "eyebrow" }, `Day ${l.day}`), h("h3", null, l.title.en), h("p", { class: "small" }, `${l.interview.length} câu hỏi + follow-up · ~20 phút`), h("button", { class: "btn btn-primary", type: "button", onclick: () => start(l.title.en, l.interview, "mock:" + l.id) }, "Bắt đầu"))),
        card(h("h3", null, "Tuỳ chọn từ Question Bank"), h("div", { class: "chips" }, E.questionCategories.filter((c) => E.questions.some((q) => q.cat === c.id)).map((c) => h("label", { class: "check chip" }, h("input", { type: "checkbox", onchange: (e) => (e.target.checked ? cats.add(c.id) : cats.delete(c.id)) }), h("span", null, c.vi)))),
          h("label", { class: "field inline" }, h("span", null, "Số câu"), h("select", { onchange: (e) => (n = +e.target.value) }, [3, 5, 8, 10].map((x) => h("option", { value: x, selected: x === 5 }, x)))),
          h("button", { class: "btn btn-primary", type: "button", onclick: custom }, "Bắt đầu ngẫu nhiên"))),
      h("p", { class: "small muted" }, "AI interviewer với follow-up động cần backend (Phase 3) — hiện follow-up lấy từ ngân hàng câu hỏi soạn sẵn."),
      box);
  });

  /* ═════════ Rubric / Check-in ═════════ */
  const RUBRIC = [["fluency", "Fluency — trôi chảy, ít ngập ngừng"], ["grammar", "Grammar — đúng thì, đúng cấu trúc"], ["vocab", "Vocabulary — dùng cụm từ chuyên môn"], ["structure", "Structure — câu trả lời có cấu trúc"], ["confidence", "Confidence — tự tin, phản xạ follow-up"]];
  E.rubricForm = function ({ label, week, checklist, onSaved }) {
    const r = {}; let notes = ""; const checked = [];
    return h("form", { class: "card rubric", onsubmit: (e) => {
      e.preventDefault();
      if (RUBRIC.some(([k]) => !r[k])) { toast("Hãy chấm đủ 5 tiêu chí.", "error"); return; }
      S().checkins.push({ id: E.util.uid(), at: new Date().toISOString(), label, week, method: "Tự đánh giá theo rubric (nghe lại bản ghi + transcript)", ratings: r, checklist: checked, notes });
      E.store.activity(); toast("Đã lưu tự đánh giá."); onSaved && onSaved();
    } },
      h("h3", null, "Tự đánh giá (1 = cần cải thiện nhiều · 5 = rất tốt)"),
      h("p", { class: "small muted" }, "Nghe lại bản ghi trước khi chấm. Đây là tự đánh giá, không phải điểm AI."),
      checklist && h("fieldset", { class: "checks" }, h("legend", null, "Checklist"), checklist.map((c) => h("label", { class: "check" }, h("input", { type: "checkbox", onchange: (e) => (e.target.checked ? checked.push(c) : checked.splice(checked.indexOf(c), 1)) }), h("span", null, c)))),
      RUBRIC.map(([k, lb]) => h("fieldset", { class: "scale" }, h("legend", null, lb), [1, 2, 3, 4, 5].map((v) => h("label", null, h("input", { type: "radio", name: k, value: v, onchange: () => (r[k] = v) }), h("span", null, v))))),
      h("label", { class: "field" }, h("span", null, "Ghi chú (lỗi lặp lại, điều cần luyện)"), h("textarea", { rows: 2, oninput: (e) => (notes = e.target.value) })),
      h("button", { class: "btn btn-primary", type: "submit" }, "Lưu đánh giá"));
  };
  const CHECKIN_STEPS = [
    { en: "Can you tell me about yourself?", vi: "Giới thiệu về bản thân.", followUps: ["What kind of products do you enjoy designing?"] },
    { en: "Tell me about a project you worked on recently.", vi: "Kể về một dự án gần đây.", followUps: ["What was your role?"] },
    { en: "Tell me about one design decision you made and why.", vi: "Kể một quyết định thiết kế và lý do.", followUps: ["What would you do differently now?"] },
    { en: "How do you handle feedback you don't agree with?", vi: "Bạn xử lý góp ý mà bạn không đồng ý thế nào?", followUps: ["Can you give a real example?"] },
  ];
  E.route("/checkin", () => {
    const n = S().checkins.filter((c) => c.label?.startsWith("Check-in")).length;
    const label = n === 0 ? "Check-in · Đầu vào" : `Check-in · lần ${n + 1}`;
    const rub = h("div");
    return page(head("Speaking Check-in", "Bài kiểm tra đầu vào và định kỳ (cuối tuần 2, 4, 6, 8) — cùng câu hỏi tương đương, cùng rubric để so sánh tiến bộ thật."),
      h("div", { class: "callout" }, "Phương thức: trả lời 4 câu + follow-up (15–20 phút), nghe lại bản ghi, tự chấm theo rubric 5 tiêu chí. App không tự sinh điểm."),
      E.interviewRunner({ title: label, steps: CHECKIN_STEPS, ref: "checkin", onFinish: () => rub.replaceChildren(E.rubricForm({ label, week: null, onSaved: () => E.go("#/progress") })) }), rub);
  });

  /* ═════════ Mistakes ═════════ */
  E.route("/mistakes", () => {
    let q = ""; const list = h("div", { class: "stack" });
    const paint = () => {
      const items = S().mistakes.filter((m) => !q || (m.original + m.corrected + m.explainVi).toLowerCase().includes(q.toLowerCase()));
      list.replaceChildren(...(items.length ? items.map((m) => { const it = S().srs[m.id]; return h("article", { class: "card mistake" },
        h("p", null, h("s", { class: "en wrong" }, m.original)), h("p", { class: "en right big" }, m.corrected, " ", speakBtn(m.corrected, { small: true })),
        m.explainVi && h("p", { lang: "vi", class: "small" }, m.explainVi), m.pattern && h("p", { class: "small" }, h("strong", null, "Câu tái sử dụng: "), h("span", { class: "en" }, m.pattern)),
        h("div", { class: "row between" }, h("span", { class: "small muted" }, `${fmtDate(m.createdAt)}${it ? ` · ôn tiếp ${it.due <= E.util.today() ? "hôm nay" : it.due.split("-").reverse().slice(0, 2).join("/")}` : ""}${m.source ? " · " + m.source.split(":")[0] : ""}`),
          h("div", { class: "row" }, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.openMistakeForm(m, paint) }, "Sửa"),
            h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: () => E.ui.confirmBox("Xoá lỗi này khỏi sổ? Không thể hoàn tác.", "Xoá", () => { S().mistakes = S().mistakes.filter((x) => x.id !== m.id); E.srs.remove(m.id); E.store.save(); paint(); }) }, icon("trash", 14), "Xoá")))); }) : [empty(S().mistakes.length ? "Không có lỗi phù hợp" : "Sổ lỗi đang trống", "Ghi lỗi từ bài tập, transcript speaking hoặc mock interview. Mỗi lỗi được đưa vào lịch ôn.")]));
    };
    paint();
    const dueM = E.srs.due().filter((d) => d.kind === "mistake").length;
    return page(head("My Mistakes", "Sổ lỗi cá nhân: câu gốc → câu đúng → giải thích → câu tái sử dụng. Ưu tiên 1–3 lỗi quan trọng mỗi buổi.",
        [dueM ? h("a", { class: "btn", href: "#/review" }, `Ôn ${dueM} lỗi đến hạn`) : null, h("button", { class: "btn btn-primary", type: "button", onclick: () => E.openMistakeForm({}, paint) }, icon("plus", 16), "Thêm lỗi")]),
      h("input", { type: "search", placeholder: "Tìm trong sổ lỗi…", "aria-label": "Tìm lỗi", oninput: (e) => { q = e.target.value; paint(); } }), list);
  });

  /* ═════════ Progress ═════════ */
  E.route("/progress", () => {
    const st = S(); const doneL = Object.values(st.lessons).filter((l) => l.status === "done").length;
    const rows = [["Buổi học hoàn thành", `${doneL}/48`, "48 buổi"], ["Cụm từ trong lịch ôn", learnedPhrases(), "200–300 cụm từ dùng chủ động"], ["Câu hỏi phỏng vấn đã luyện", `${Object.keys(st.questionsPracticed).length}/100`, "Ít nhất 50/100"], ["Tổng thời gian nói", fmtMin(speakingSeconds()), "Nói liên tục 2–3 phút"], ["Lượt luyện nói", st.speaking.length, "—"], ["Case study có ghi chú", Object.values(st.portfolio).filter((p) => Object.values(p).some((v) => v && v.trim())).length, "Ít nhất 3 case study"], ["Lỗi trong sổ", st.mistakes.length, "Giảm lỗi lặp lại"], ["Streak hiện tại / kỷ lục", `${E.store.currentStreak()} / ${st.streak.best} ngày`, "Không chạy theo streak"]];
    const last14 = Array.from({ length: 14 }, (_, i) => E.util.addDays(E.util.today(), i - 13));
    const perDay = last14.map((d) => st.speaking.filter((s) => E.util.dateStr(new Date(s.at)) === d).reduce((a, s) => a + s.seconds, 0));
    const maxD = Math.max(...perDay, 1);
    const fileIn = h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: async (e) => { const file = e.target.files[0]; if (!file) return; try { E.store.importJSON(await file.text()); toast("Đã khôi phục dữ liệu."); E.applySettings(); E.rerender(); } catch (err) { toast("Import thất bại: " + err.message, "error"); } } });
    return page(head("My Progress", "Chỉ hiển thị số đo thực tế. Mục tiêu đề xuất không phải cam kết trình độ sau 8 tuần."),
      card(h("table", { class: "table" }, h("thead", null, h("tr", null, h("th", null, "Chỉ số"), h("th", null, "Hiện tại"), h("th", null, "Mục tiêu đề xuất"))), h("tbody", null, rows.map((r) => h("tr", null, r.map((c) => h("td", null, String(c)))))))),
      card(h("h2", null, "Tiến độ theo tuần"), E.weeks.map((w) => { const d = E.schedule.filter((s) => Math.ceil(s[0] / 6) === w.week && statusOf("d" + String(s[0]).padStart(2, "0")) === "done").length; return h("div", { class: "week-row" }, h("span", { class: "wk" }, `W${w.week}`), h("span", { class: "wk-title" }, w.en), progressBar(d, 6), h("span", { class: "small" }, `${d}/6`)); })),
      card(h("h2", null, "Thời gian nói 14 ngày gần nhất"), perDay.some(Boolean) ? h("div", { class: "spark", role: "img", "aria-label": "Biểu đồ số phút nói mỗi ngày" }, perDay.map((s, i) => h("div", { class: "spark-col", title: `${last14[i].split("-").reverse().slice(0, 2).join("/")}: ${fmtMin(s)}` }, h("span", { style: { height: `${Math.max(2, (s / maxD) * 100)}%` }, class: s ? "" : "zero" }), h("small", null, last14[i].slice(8))))) : h("p", { class: "muted" }, "Chưa có dữ liệu luyện nói.")),
      (() => { const ps = E.pronStats(); return card(h("h2", null, "Phát âm (chấm bởi Shadowly)"), ps ? [h("p", null, `${ps.n} lượt chấm · điểm trung bình 20 lượt gần nhất: `, h("strong", null, ps.avg)), ps.weakTop.length ? h("div", null, h("p", { class: "small muted" }, "Từ hay bị chấm yếu (số lần):"), h("div", { class: "chips" }, ps.weakTop.map(([w, n]) => h("button", { type: "button", class: "chip en", onclick: () => E.speech.speak(w, { rate: 0.75 }) }, `${w} · ${n}`)))) : null] : h("p", { class: "muted" }, E.backend.ok ? "Chưa có lượt chấm nào. Ghi âm ở bước Shadowing để được chấm điểm." : "Chấm phát âm có khi mở app trong Shadowly (đã đăng nhập).")); })(),
      card(h("div", { class: "row between" }, h("h2", null, "Speaking check-in"), h("a", { class: "btn btn-sm", href: "#/checkin" }, "Làm check-in")),
        st.checkins.length ? h("table", { class: "table" }, h("thead", null, h("tr", null, ["Ngày", "Bài", ...RUBRIC.map(([k]) => k), "Ghi chú"].map((x) => h("th", null, x)))), h("tbody", null, st.checkins.map((c) => h("tr", null, h("td", null, fmtDate(c.at)), h("td", null, c.label), RUBRIC.map(([k]) => h("td", null, c.ratings[k])), h("td", { class: "small" }, c.notes || "—")))))
          : h("p", { class: "muted" }, "Chưa có check-in. Làm bài đầu vào để có mốc so sánh."),
        h("p", { class: "small muted" }, "Phương thức: tự đánh giá theo rubric 5 tiêu chí sau khi nghe lại bản ghi.")),
      card(h("h2", null, "Dữ liệu"), h("p", { class: "small muted" }, "Dữ liệu lưu trên trình duyệt này (localStorage), không đồng bộ giữa thiết bị. Export hoặc Copy JSON định kỳ để sao lưu/chuyển máy. Bản ghi âm không nằm trong dữ liệu export."),
        E.inFrame && h("p", { class: "small" }, "Đang mở qua link claude.ai: nút Export file có thể bị chặn — dùng Copy JSON."),
        h("div", { class: "row" },
          h("button", { class: "btn", type: "button", onclick: () => { const blob = new Blob([E.store.exportJSON()], { type: "application/json" }); const a = h("a", { href: URL.createObjectURL(blob), download: `efpd-backup-${E.util.today()}.json` }); document.body.appendChild(a); a.click(); a.remove(); toast("Đã xuất file sao lưu."); } }, icon("download", 16), "Export JSON"),
          h("button", { class: "btn", type: "button", onclick: () => { const txt = E.store.exportJSON(); (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("Đã copy dữ liệu — dán vào file .json để lưu."), () => modal("Copy dữ liệu", () => h("textarea", { rows: 12, value: txt, readonly: true, onfocus: (e) => e.target.select() }))); } }, "Copy JSON"),
          h("button", { class: "btn", type: "button", onclick: () => fileIn.click() }, icon("upload", 16), "Import file"), fileIn,
          h("button", { class: "btn", type: "button", onclick: () => modal("Dán dữ liệu sao lưu", (close) => { let v = ""; return h("div", { class: "stack" }, h("textarea", { rows: 10, placeholder: "Dán nội dung JSON đã export/copy…", oninput: (e) => (v = e.target.value) }), h("button", { class: "btn btn-primary", type: "button", onclick: () => { try { E.store.importJSON(v); close(); toast("Đã khôi phục dữ liệu."); E.applySettings(); E.rerender(); } catch (err) { toast("Import thất bại: " + err.message, "error"); } } }, "Khôi phục")); }) }, "Dán JSON"),
          h("button", { class: "btn btn-danger", type: "button", onclick: () => E.ui.confirmBox("Xoá toàn bộ tiến độ, sổ lỗi, ghi chú trên trình duyệt này? Không thể hoàn tác (hãy Export hoặc Copy dữ liệu trước).", "Xoá toàn bộ", () => { E.store.reset(); E.applySettings(); toast("Đã xoá dữ liệu."); E.go("#/"); }) }, icon("trash", 16), "Xoá toàn bộ dữ liệu"))));
  });

  /* ═════════ Settings ═════════ */
  E.route("/settings", () => {
    const st = S().settings;
    const voiceSel = h("select", { "aria-label": "Giọng đọc", onchange: (e) => { st.voiceURI = e.target.value; E.store.save(); } }, h("option", { value: "" }, "Tự chọn (en-US)"), E.speech.voices().map((v) => h("option", { value: v.voiceURI, selected: v.voiceURI === st.voiceURI }, `${v.name} (${v.lang})`)));
    return page(head("Settings"),
      card(h("div", { class: "form-grid" },
        h("label", { class: "check" }, h("input", { type: "checkbox", checked: st.showVi, onchange: (e) => { st.showVi = e.target.checked; E.store.save(); E.applySettings(); } }), h("span", null, "Hiện tiếng Việt mặc định")),
        h("div", { class: "field" }, h("span", null, "Tốc độ đọc mặc định"), E.rateControl()),
        E.backend.ok && h("label", { class: "field" }, h("span", null, "Nguồn giọng đọc"), h("select", { onchange: (e) => { st.ttsEngine = e.target.value; E.store.save(); E.rerender(); } }, h("option", { value: "azure", selected: st.ttsEngine === "azure" }, "Azure Neural (Shadowly) — tự nhiên hơn"), h("option", { value: "browser", selected: st.ttsEngine !== "azure" }, "Giọng của trình duyệt — miễn phí, offline"))),
        E.backend.ok && st.ttsEngine === "azure"
          ? h("div", { class: "field" }, h("span", null, "Giọng Azure (accent cũng dùng để chấm phát âm)"), h("div", { class: "row nowrap" }, h("select", { onchange: (e) => { st.azureVoice = e.target.value; E.store.save(); } }, E.AZURE_VOICES.map(([v, l]) => h("option", { value: v, selected: st.azureVoice === v }, l))), speakBtn("I'm a product designer with over three years of experience.", { label: "Thử giọng" })))
          : h("div", { class: "field" }, h("span", null, "Giọng đọc mẫu"), h("div", { class: "row nowrap" }, voiceSel, speakBtn("I'm a product designer with over three years of experience.", { label: "Thử giọng" }))),
        !E.backend.ok && h("label", { class: "field" }, h("span", null, "URL Shadowly (app chấm phát âm của bạn)"), h("input", { type: "url", value: st.shadowlyUrl, oninput: (e) => { st.shadowlyUrl = e.target.value.trim(); E.store.save(); } }), h("small", { class: "muted" }, "Mặc định http://localhost:3000 — chạy `npm run dev` trong thư mục shadowing-test. Nếu deploy, dùng URL HTTPS.")),
        E.shadowly.link("I'm a product designer with over three years of experience.", "Thử mở Shadowly", "btn btn-ghost"))));
  });
})();
