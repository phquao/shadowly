/* Core: store, SRS, text utils, speech, UI helpers, router. Không dependency. */
(function () {
  const E = (window.EFPD = window.EFPD || {});

  /* ───────── Utils ───────── */
  const pad = (n) => String(n).padStart(2, "0");
  const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => dateStr(new Date());
  const addDays = (ds, n) => { const d = new Date(ds + "T00:00:00"); d.setDate(d.getDate() + n); return dateStr(d); };
  const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  function seededShuffle(arr, seed) {
    const a = arr.slice(); let x = hash(seed) || 1;
    for (let i = a.length - 1; i > 0; i--) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; const j = (x >>> 0) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.join("|") === arr.join("|") && a.length > 1) a.push(a.shift());
    return a;
  }
  const fmtSec = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
  E.util = { today, addDays, daysBetween, uid, seededShuffle, fmtSec, dateStr };

  /* ───────── Text ───────── */
  const norm = (s) => (s || "").toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9'\s/-]/g, " ").replace(/\s+/g, " ").trim();
  const words = (s) => norm(s).split(" ").filter(Boolean);
  /** Word diff (LCS): trả về [{w, op: 'same'|'add'|'del'}] — add = có trong đáp án mà người học thiếu. */
  function diffWords(user, answer) {
    const a = (user || "").trim().split(/\s+/).filter(Boolean), b = (answer || "").trim().split(/\s+/).filter(Boolean);
    const na = a.map(norm), nb = b.map(norm);
    const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) dp[i][j] = na[i] === nb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < a.length && j < b.length) { if (na[i] === nb[j]) { out.push({ w: b[j], op: "same" }); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ w: a[i++], op: "del" }); else out.push({ w: b[j++], op: "add" }); }
    while (i < a.length) out.push({ w: a[i++], op: "del" });
    while (j < b.length) out.push({ w: b[j++], op: "add" });
    return out;
  }
  const sameText = (a, b) => norm(a) === norm(b);
  /** Kiểm tra key phrase có xuất hiện (hỗ trợ "a / b" là phương án thay thế, bỏ phần trong ngoặc). */
  function hasKey(text, key) {
    const t = " " + norm(text) + " ";
    return key.replace(/\(.*?\)/g, "").split("/").map((k) => norm(k.replace(/\+.*$/, "").replace(/…|\.\.\./g, " "))).filter(Boolean)
      .some((k) => k.split(" ").every((w) => t.includes(" " + w + " ") || t.includes(" " + w)));
  }
  const splitSentences = (text) => (text || "").replace(/\s+/g, " ").match(/[^.!?]+[.!?]+["”]?|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) || [];
  E.text = { norm, words, diffWords, sameText, hasKey, splitSentences };

  /* ───────── Store ───────── */
  const KEY = "efpd:state", META_KEY = "efpd:syncMeta", SCHEMA = 2;
  const STEPS = ["vocab", "grammar", "shadow", "build", "speak", "review"];
  const REVIEW_STEPS = ["recall", "mock", "self"];
  function defaultState() {
    return {
      schemaVersion: SCHEMA, createdAt: new Date().toISOString(),
      streak: { current: 0, best: 0, lastDate: null }, activeDays: [],
      lessons: {}, answers: {}, bookmarks: [], srs: {}, mistakes: [], speaking: [],
      questionsPracticed: {}, checkins: [], portfolio: {}, profile: null,
      customVocab: {}, wordScores: {}, grammar: {},
      settings: { theme: "system", showVi: true, rate: 1, voiceURI: "", shadowlyUrl: "http://localhost:3000" },
    };
  }
  function migrate(s) {
    if (!s || typeof s !== "object") return defaultState();
    const d = defaultState();
    const out = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, streak: { ...d.streak, ...(s.streak || {}) } };
    // v1 → v2: thêm customVocab, wordScores, grammar (đã có giá trị mặc định ở trên — chỉ cần chắc kiểu object)
    for (const k of ["customVocab", "wordScores", "grammar"]) if (!out[k] || typeof out[k] !== "object" || Array.isArray(out[k])) out[k] = {};
    out.schemaVersion = SCHEMA;
    return out;
  }
  let state; let storageOk = true;
  try { state = migrate(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { storageOk = false; state = defaultState(); }
  let saveTimer = null;
  /** Đánh dấu thời điểm sửa (để đồng bộ với tài khoản Shadowly: bản mới hơn thắng) và hẹn gửi lên. */
  function touch() {
    try { localStorage.setItem(META_KEY, JSON.stringify({ updatedAt: new Date().toISOString() })); } catch (e) {}
    if (E.syncLearnSoon) E.syncLearnSoon();
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; touch(); }
      catch (e) { storageOk = false; E.ui && E.ui.toast("Không lưu được tiến độ (trình duyệt chặn bộ nhớ). Hãy export dữ liệu thường xuyên.", "error"); }
    }, 150);
  }
  function flush() { clearTimeout(saveTimer); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  window.addEventListener("beforeunload", flush);

  /** Ghi nhận hoạt động trong ngày → cập nhật streak. Không phạt khi bỏ lỡ, chỉ đếm lại chuỗi. */
  function activity() {
    const t = today();
    if (!state.activeDays.includes(t)) {
      state.activeDays.push(t);
      const last = state.streak.lastDate;
      state.streak.current = last && daysBetween(last, t) === 1 ? state.streak.current + 1 : 1;
      state.streak.best = Math.max(state.streak.best, state.streak.current);
      state.streak.lastDate = t;
    }
    save();
  }
  function currentStreak() {
    const last = state.streak.lastDate; if (!last) return 0;
    return daysBetween(last, today()) <= 1 ? state.streak.current : 0;
  }
  const lessonState = (id) => (state.lessons[id] ||= { status: "todo", steps: {}, startedAt: null, completedAt: null });
  function setStep(lesson, step, done = true) {
    const ls = lessonState(lesson.id);
    ls.steps[step] = done;
    if (!ls.startedAt) ls.startedAt = new Date().toISOString();
    const steps = lesson.type === "review" ? REVIEW_STEPS : STEPS;
    const all = steps.every((s) => ls.steps[s]);
    if (all && ls.status !== "done") { ls.status = "done"; ls.completedAt = new Date().toISOString(); }
    else if (!all) { ls.status = "doing"; ls.completedAt = null; }
    activity();
  }
  const profile = () => state.profile || E.defaultProfile;
  E.store = {
    get state() { return state; }, save, flush, activity, currentStreak, lessonState, setStep, profile, STEPS, REVIEW_STEPS,
    get storageOk() { return storageOk; },
    exportJSON() { return JSON.stringify({ app: "english-for-product-designers", exportedAt: new Date().toISOString(), state }, null, 2); },
    importJSON(text) {
      const data = JSON.parse(text);
      const s = data.state || data;
      if (!s || typeof s !== "object" || !("lessons" in s)) throw new Error("File không đúng định dạng dữ liệu của app.");
      state = migrate(s); flush(); touch();
    },
    reset() { state = defaultState(); flush(); touch(); },
    /** Thay bằng bản từ tài khoản (máy khác). Không đánh dấu sửa, để khỏi gửi ngược lên. */
    replaceFromServer(s, updatedAt) {
      state = migrate(s); flush();
      try { localStorage.setItem(META_KEY, JSON.stringify({ updatedAt })); } catch (e) {}
    },
    get updatedAt() { try { return (JSON.parse(localStorage.getItem(META_KEY) || "null") || {}).updatedAt || null; } catch (e) { return null; } },
  };

  /* ───────── SRS ───────── */
  const INTERVALS = [1, 3, 7, 14, 30, 60];
  const srs = {
    add(id, kind) {
      if (state.srs[id]) return;
      state.srs[id] = { kind, step: 0, due: addDays(today(), 1), last: today(), reps: 0, lapses: 0 };
      save();
    },
    remove(id) { delete state.srs[id]; save(); },
    rate(id, grade) {
      const it = state.srs[id]; if (!it) return;
      if (grade === "again") { it.step = 0; it.due = today(); it.lapses++; }
      else if (grade === "hard") { it.due = addDays(today(), Math.max(1, Math.ceil(INTERVALS[it.step] / 2))); }
      else { it.step = Math.min(INTERVALS.length - 1, it.step + (grade === "easy" ? 2 : 1)); it.due = addDays(today(), INTERVALS[it.step]); }
      it.reps++; it.last = today(); activity();
    },
    due() {
      const t = today();
      return Object.entries(state.srs).filter(([, v]) => v.due <= t).sort((a, b) => b[1].lapses - a[1].lapses || a[1].due.localeCompare(b[1].due)).map(([id, v]) => ({ id, ...v }));
    },
    nextLabel(id, grade) {
      const it = state.srs[id]; if (!it) return "";
      if (grade === "again") return "hôm nay";
      if (grade === "hard") return `${Math.max(1, Math.ceil(INTERVALS[it.step] / 2))} ngày`;
      return `${INTERVALS[Math.min(INTERVALS.length - 1, it.step + (grade === "easy" ? 2 : 1))]} ngày`;
    },
  };
  E.srs = srs;

  /* ───────── Content index ───────── */
  E.idx = {
    lesson: (id) => E.lessons.find((l) => l.id === id),
    lessonByDay: (d) => E.lessons.find((l) => l.day === d),
    /** Từ của buổi học = từ có sẵn + từ người học thêm (state.customVocab). */
    vocabOf: (l) => [...(l.vocab || []), ...((state.customVocab || {})[l.id] || [])],
    phrase(id) { for (const l of E.lessons) { const p = E.idx.vocabOf(l).find((v) => v.id === id); if (p) return { ...p, lesson: l }; } return null; },
    pattern(id) { for (const l of E.lessons) { const p = (l.grammar || []).find((g) => g.id === id); if (p) return { ...p, lesson: l }; } return null; },
    allPhrases: () => E.lessons.flatMap((l) => E.idx.vocabOf(l).map((v) => ({ ...v, lesson: l }))),
    allPatterns: () => E.lessons.flatMap((l) => (l.grammar || []).map((g) => ({ ...g, lesson: l }))),
    question: (id) => E.questions.find((q) => q.id === id),
    project: (id) => E.projects.find((p) => p.id === id),
  };

  /* ───────── Speech ───────── */
  const synth = window.speechSynthesis;
  let voices = [];
  function loadVoices() { voices = synth ? synth.getVoices().filter((v) => /^en/i.test(v.lang)) : []; }
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const speech = {
    ttsSupported: !!synth,
    sttSupported: !!Rec,
    recordSupported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder),
    voices: () => voices,
    pickVoice() {
      const pref = state.settings.voiceURI;
      return voices.find((v) => v.voiceURI === pref) || voices.find((v) => v.lang === "en-US" && /natural|google|samantha|aria|jenny/i.test(v.name)) || voices.find((v) => v.lang === "en-US") || voices[0] || null;
    },
    speak(text, { rate, onend, onboundary } = {}) {
      if (!synth) { E.ui.toast("Trình duyệt không hỗ trợ đọc mẫu (Text-to-Speech).", "error"); return; }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = speech.pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "en-US";
      u.rate = rate || state.settings.rate || 1;
      if (onend) { u.onend = onend; u.onerror = onend; }
      if (onboundary) u.onboundary = onboundary;
      synth.speak(u);
      return u;
    },
    stop() { synth && synth.cancel(); },
    /** Ghi âm. Trả về controller {stop(): Promise<{url, blob, seconds}>}. */
    async record() {
      if (!speech.recordSupported) throw new Error("Trình duyệt không hỗ trợ ghi âm.");
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { throw new Error(E.inFrame ? "Micro bị chặn khi mở app qua link claude.ai. Để thu âm, mở bản trên máy (index.html) bằng Chrome/Edge." : e && e.name === "NotAllowedError" ? "Bạn chưa cho phép dùng micro. Bật quyền micro cho trang này rồi thử lại." : "Không mở được micro: " + (e.message || e.name)); }
      const mr = new MediaRecorder(stream); const chunks = []; const t0 = Date.now();
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.start();
      return {
        stop: () => new Promise((res) => {
          mr.onstop = () => { stream.getTracks().forEach((t) => t.stop()); const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" }); res({ blob, url: URL.createObjectURL(blob), seconds: (Date.now() - t0) / 1000 }); };
          mr.state !== "inactive" ? mr.stop() : mr.onstop();
        }),
      };
    },
    /** Speech-to-text liên tục. onText(finalText, interimText). */
    listen(onText, onError) {
      if (!Rec) return null;
      const r = new Rec(); r.lang = "en-US"; r.continuous = true; r.interimResults = true;
      let finalText = ""; let stopped = false;
      r.onresult = (e) => { let interim = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += t.trim() + " "; else interim += t; } onText(finalText.trim(), interim.trim()); };
      let reported = false;
      r.onerror = (e) => {
        if (e.error === "no-speech" || e.error === "aborted") return;
        stopped = true; // lỗi không tự phục hồi → không restart, chỉ báo 1 lần
        if (reported) return; reported = true;
        const msg = { "not-allowed": E.inFrame ? "Speech-to-text bị chặn khi mở qua link claude.ai — mở bản trên máy để dùng." : "Speech-to-text bị chặn quyền micro.", "service-not-allowed": "Trình duyệt không cho dùng dịch vụ speech-to-text.", "audio-capture": "Speech-to-text không truy cập được micro.", network: "Speech-to-text cần kết nối mạng (dịch vụ nhận dạng của trình duyệt)." }[e.error] || "Speech-to-text lỗi: " + e.error;
        onError && onError(msg);
      };
      r.onend = () => { if (!stopped) { try { r.start(); } catch (e) {} } };
      try { r.start(); } catch (e) { onError && onError("Không khởi động được speech-to-text."); return null; }
      return { stop() { stopped = true; try { r.stop(); } catch (e) {} return finalText.trim(); } };
    },
  };
  E.speech = speech;
  /* Bản ghi trong phiên — không lưu bền (PRD: không lưu audio vào localStorage). */
  E.recordings = new Map();

  /* Phát lại bản ghi của người học, khuếch đại về mức to chuẩn (mic laptop thường thu nhỏ).
     Không khuếch đại quá PLAY_MAX_GAIN: tăng nhiều thì tiếng ồn nền cũng to lên, nghe rè. */
  const PLAY_PEAK = 0.9, PLAY_MAX_GAIN = 3;
  let playCtx = null, playing = null;
  const decoded = new WeakMap();
  async function ctxReady() {
    playCtx ||= new AudioContext();
    if (playCtx.state === "suspended") await playCtx.resume();
    return playCtx;
  }
  /** Giải mã bản ghi (có cache) và tính hệ số khuếch đại đưa đỉnh về PLAY_PEAK. */
  async function analyse(rec) {
    const blob = rec.blob || (await (await fetch(rec.url)).blob());
    let d = decoded.get(rec);
    if (!d) {
      const buf = await (await ctxReady()).decodeAudioData(await blob.arrayBuffer());
      let peak = 0;
      for (let c = 0; c < buf.numberOfChannels; c++) { const x = buf.getChannelData(c); for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > peak) peak = a; } }
      d = { buf, gain: peak > 0 ? Math.min(PLAY_MAX_GAIN, Math.max(1, PLAY_PEAK / peak)) : 1 };
      decoded.set(rec, d);
    }
    return d;
  }
  /**
   * Gắn khuếch đại vào thẻ <audio controls> (giữ nguyên thanh phát của trình duyệt).
   * rec: { url, blob? }. Trả lại chính thẻ audio.
   */
  E.boostAudio = function (el, rec) {
    let ready = false, preparing = false;
    el.addEventListener("play", async () => {
      E.speech.stop();
      if (playing) { try { playing.stop(); } catch (_) { /* đã dừng */ } playing = null; }
      if (ready || preparing) return;
      // Lần phát đầu: tạm dừng, nối bộ khuếch đại xong rồi mới phát.
      // Nối trong lúc đang phát thì âm lượng đổi giữa chừng, nghe bị giựt.
      preparing = true;
      el.pause();
      try {
        const ctx = await ctxReady();
        const { gain } = await analyse(rec);
        if (!el._gain) { const g = ctx.createGain(); ctx.createMediaElementSource(el).connect(g).connect(ctx.destination); el._gain = g; }
        el._gain.gain.value = gain;
      } catch (_) { /* Web Audio lỗi: thẻ audio vẫn phát ở âm lượng gốc */ }
      ready = true;
      preparing = false;
      el.play().catch(() => { /* người học đã bấm dừng */ });
    });
    return el;
  };
  E.playRecording = async function (rec) {
    E.speech.stop();
    if (playing) { try { playing.stop(); } catch (_) { /* đã dừng */ } playing = null; }
    try {
      const playCtx = await ctxReady();
      const d = await analyse(rec);
      const src = playCtx.createBufferSource(); const g = playCtx.createGain();
      src.buffer = d.buf; g.gain.value = d.gain;
      src.connect(g).connect(playCtx.destination);
      src.onended = () => { if (playing === src) playing = null; };
      playing = src; src.start();
    } catch (e) {
      // Web Audio lỗi → phát thẳng bằng thẻ audio (âm lượng gốc).
      new Audio(rec.url).play().catch((err) => E.ui.toast("Không phát được bản ghi: " + err.message, "error"));
    }
  };

  /* ───────── Shadowly ───────── */
  E.shadowly = {
    url(text) { const base = (state.settings.shadowlyUrl || "").replace(/\/+$/, ""); return `${base}/?passage=${encodeURIComponent(text)}&accent=en-US`; },
    /** Link mở Shadowly — dùng <a target=_blank> (window.open bị chặn trong khung sandbox). textFn đọc lúc bấm. */
    link(textFn, label, cls = "btn btn-ghost btn-sm", iconOnly = false) {
      const get = () => (typeof textFn === "function" ? textFn() : textFn) || "";
      const a = E.ui.h("a", { class: cls, href: E.shadowly.url(get()), target: "_blank", rel: "noopener", title: "Chấm phát âm trong Shadowly", "aria-label": iconOnly ? label : null });
      a.addEventListener("click", () => { const t = get(); a.href = E.shadowly.url(t); try { navigator.clipboard && navigator.clipboard.writeText(t).catch(() => {}); } catch (e) {} });
      E.ui.append(a, [E.ui.icon("external", 14), iconOnly ? null : label]);
      return a;
    },
  };
  E.inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

  /* ───────── UI helpers ───────── */
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === "html") el.innerHTML = v;
      else if (k === "value") el.value = v;
      else if (k in el && k !== "list" && k !== "type" && typeof v !== "string") el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    append(el, children);
    return el;
  }
  function append(el, children) {
    for (const c of children.flat(Infinity)) { if (c == null || c === false) continue; el.appendChild(c instanceof Node ? c : document.createTextNode(String(c))); }
    return el;
  }
  const ICONS = {
    play: '<path d="M7 5v14l11-7z" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    starFill: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor"/>',
    check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
    home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 5v16"/>', text: '<path d="M4 6h16M4 12h10M4 18h13"/>',
    wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', alert: '<path d="M12 4 2 20h20zM12 10v4M12 17v.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    repeat: '<path d="M4 12V9a3 3 0 0 1 3-3h12l-3-3M20 12v3a3 3 0 0 1-3 3H5l3 3"/>', external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 3s1-3 1-7z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" fill="currentColor" stroke="none"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>', chevronDown: '<path d="m6 9 6 6 6-6"/>', left: '<path d="M15 18l-6-6 6-6"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', half: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>', swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    download: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>', upload: '<path d="M12 20V8M6 14l6-6 6 6M4 4h16"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  };
  function icon(name, size = 18) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", size); s.setAttribute("height", size);
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = ICONS[name] || ""; return s;
  }
  function toast(msg, kind = "ok") {
    const box = document.getElementById("toasts");
    if ([...box.children].some((x) => x.textContent === msg)) return;
    const t = h("div", { class: `toast toast-${kind}`, role: kind === "error" ? "alert" : "status" }, msg);
    box.appendChild(t); setTimeout(() => t.classList.add("out"), 3800); setTimeout(() => t.remove(), 4300);
  }
  /** Nút đọc mẫu. */
  function speakBtn(text, opts = {}) {
    const b = h("button", { class: "icon-btn" + (opts.small ? " sm" : ""), type: "button", "aria-label": opts.label || "Nghe phát âm", title: opts.label || "Nghe phát âm" }, icon("play", opts.small ? 14 : 16));
    b.onclick = () => {
      if (b.classList.contains("playing")) { speech.stop(); b.classList.remove("playing"); return; }
      document.querySelectorAll(".icon-btn.playing").forEach((x) => x.classList.remove("playing"));
      b.classList.add("playing");
      speech.speak(typeof text === "function" ? text() : text, { rate: opts.rate && opts.rate(), onend: () => b.classList.remove("playing") });
    };
    return b;
  }
  /** Văn bản tiếng Việt — ẩn/hiện theo toggle toàn cục (body.hide-vi). */
  const vi = (text, cls = "") => h("span", { class: "vi " + cls, lang: "vi" }, text);
  /** Khối ẩn mặc định, bấm để hiện. */
  function reveal(label, contentFn, { open = false } = {}) {
    const wrap = h("div", { class: "reveal" });
    const body = h("div", { class: "reveal-body", hidden: !open });
    const btn = h("button", { class: "btn btn-ghost btn-sm", type: "button", "aria-expanded": String(open) }, icon("eye", 16), open ? "Ẩn" : label);
    let built = false;
    const build = () => { if (!built) { append(body, [contentFn()]); built = true; } };
    if (open) build();
    btn.onclick = () => { const show = body.hidden; if (show) build(); body.hidden = !show; btn.setAttribute("aria-expanded", String(show)); btn.lastChild.textContent = show ? "Ẩn" : label; };
    return append(wrap, [btn, body]);
  }
  const empty = (title, desc, action) => h("div", { class: "empty" }, icon("folder", 28), h("h3", null, title), desc && h("p", null, desc), action);
  const progressBar = (value, max, label) => h("div", { class: "bar", role: "progressbar", "aria-valuenow": value, "aria-valuemin": 0, "aria-valuemax": max, "aria-label": label || "Tiến độ" }, h("span", { style: { width: `${max ? Math.round((value / max) * 100) : 0}%` } }));
  function modal(title, contentFn, opts = {}) {
    const close = () => { back.remove(); document.removeEventListener("keydown", onKey); speech.stop(); last && last.focus(); };
    const onKey = (e) => e.key === "Escape" && close();
    const last = document.activeElement;
    const dlg = h("div", { class: "modal" + (opts.wide ? " wide" : ""), role: "dialog", "aria-modal": "true", "aria-label": title },
      h("div", { class: "modal-head" }, h("h2", null, title), h("button", { class: "icon-btn", type: "button", "aria-label": "Đóng", onclick: close }, icon("x"))),
      h("div", { class: "modal-body" }, contentFn(close)));
    const back = h("div", { class: "modal-back", onclick: (e) => e.target === back && close() }, dlg);
    document.body.appendChild(back); document.addEventListener("keydown", onKey);
    setTimeout(() => (dlg.querySelector("button, textarea, input") || dlg).focus(), 30);
    return close;
  }
  /** Hộp xác nhận trong trang (confirm() bị chặn khi mở qua link). */
  function confirmBox(message, okLabel, onYes) {
    modal("Xác nhận", (close) => h("div", { class: "stack" }, h("p", null, message),
      h("div", { class: "row end" }, h("button", { class: "btn btn-ghost", type: "button", onclick: close }, "Huỷ"),
        h("button", { class: "btn btn-danger-solid", type: "button", onclick: () => { close(); onYes(); } }, okLabel))));
  }
  function bookmarkBtn(id) {
    const on = () => state.bookmarks.includes(id);
    const b = h("button", { class: "icon-btn bm", type: "button" });
    const paint = () => { b.replaceChildren(icon(on() ? "starFill" : "star", 16)); b.setAttribute("aria-pressed", String(on())); b.setAttribute("aria-label", on() ? "Bỏ bookmark" : "Bookmark"); b.title = on() ? "Bỏ bookmark" : "Bookmark"; b.classList.toggle("on", on()); };
    b.onclick = () => { if (on()) state.bookmarks = state.bookmarks.filter((x) => x !== id); else state.bookmarks.push(id); save(); paint(); };
    paint(); return b;
  }
  /** Hiển thị diff từ: từ thiếu (add) gạch chân xanh, từ thừa/sai (del) gạch ngang đỏ. */
  const diffView = (user, answer) => h("p", { class: "diff" }, E.text.diffWords(user, answer).map((d) => [h("span", { class: "d-" + d.op }, d.w), " "]));
  /** Linh vật Bubbi (SVG trang trí). */
  function bubbi(w = 48, hgt = 44) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 88 80"); s.setAttribute("width", w); s.setAttribute("height", hgt); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "bubbi");
    s.innerHTML = '<path d="M10 34c0-17 14-28 34-28s34 11 34 28-14 28-34 28c-4 0-8-.4-11-1.3L16 70l3-13C13 51 10 43 10 34z" fill="#bfe0ff" stroke="#23324d" stroke-width="3" stroke-linejoin="round"/><circle cx="33" cy="32" r="4.5" fill="#23324d"/><circle cx="55" cy="32" r="4.5" fill="#23324d"/><circle cx="34.5" cy="30.5" r="1.4" fill="#fff"/><circle cx="56.5" cy="30.5" r="1.4" fill="#fff"/><path d="M38 41c3 3.5 9 3.5 12 0" fill="none" stroke="#23324d" stroke-width="3" stroke-linecap="round"/><ellipse cx="25" cy="41" rx="5" ry="3" fill="#ffb8a8"/><ellipse cx="63" cy="41" rx="5" ry="3" fill="#ffb8a8"/>';
    return s;
  }
  /** Điểm phát âm → số sao: ≥85 ba sao · 70–84 hai · 50–69 một · <50 không. */
  const starCount = (score) => (score >= 85 ? 3 : score >= 70 ? 2 : score >= 50 ? 1 : 0);
  function stars(score, small) {
    const n = starCount(score);
    const wrap = h("span", { class: "stars" + (small ? " sm" : ""), role: "img", "aria-label": `${n}/3 sao · ${score} điểm` });
    for (let i = 0; i < 3; i++) {
      const s = icon(i < n ? "starFill" : "star", small ? 16 : 20);
      s.style.color = i < n ? "#ffc83d" : "#9aa8c4"; if (i < n) { s.setAttribute("stroke", "#23324d"); }
      wrap.appendChild(s);
    }
    wrap.appendChild(h("span", { class: "n" }, String(score)));
    return wrap;
  }
  /** Breadcrumb: items = [[label, href|null], …]; phần tử cuối là trang hiện tại. */
  function crumb(items) {
    return h("nav", { class: "crumb", "aria-label": "Breadcrumb" }, h("ol", null, items.map(([label, href], i) => {
      const last = i === items.length - 1;
      return h("li", null, i ? icon("chevron", 14) : null, last || !href ? h("span", { "aria-current": last ? "page" : null }, label) : h("a", { href }, label));
    })));
  }
  E.ui = { h, append, icon, toast, speakBtn, vi, reveal, empty, progressBar, modal, bookmarkBtn, diffView, confirmBox, bubbi, stars, starCount, crumb };

  /* ───────── Router ───────── */
  const routes = [];
  E.route = (pattern, render) => routes.push({ re: new RegExp("^" + pattern.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$"), render });
  E.go = (hash) => { location.hash = hash; };
  E.rerender = () => renderRoute(true);
  function renderRoute(keepScroll) {
    const path = (location.hash || "#/").slice(1) || "/";
    const main = document.getElementById("main");
    speech.stop();
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) {
        const y = window.scrollY;
        let node;
        try { node = r.render(m.groups || {}); }
        catch (err) { console.error(err); node = h("div", { class: "page" }, h("div", { class: "callout callout-error" }, h("strong", null, "Có lỗi khi mở trang này."), h("p", null, String(err.message || err)), h("a", { href: "#/", class: "btn" }, "Về Dashboard"))); }
        main.replaceChildren(node);
        const slot = document.getElementById("top-slot"); // trang có [data-topbar] → đưa lên thanh trên cùng
        if (slot) { const tb = node.querySelector && node.querySelector("[data-topbar]"); slot.replaceChildren(...(tb ? [tb] : [])); }
        document.body.classList.toggle("focus", path.startsWith("/lesson/")); // màn học: ẩn sidebar, mở bằng nút menu
        document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("active", path === a.getAttribute("href").slice(1) || !!(a.dataset.prefix && path.startsWith(a.dataset.prefix))));
        document.body.classList.remove("nav-open");
        if (keepScroll) window.scrollTo(0, y); else { window.scrollTo(0, 0); const h1 = main.querySelector("h1"); if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); } }
        return;
      }
    }
    document.getElementById("top-slot")?.replaceChildren();
    main.replaceChildren(h("div", { class: "page" }, empty("Không tìm thấy trang", "Đường dẫn không tồn tại.", h("a", { href: "#/", class: "btn" }, "Về Dashboard"))));
  }
  window.addEventListener("hashchange", () => renderRoute(false));
  E.start = () => renderRoute(false);
})();
