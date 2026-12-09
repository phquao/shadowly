/* Backend Shadowly (cùng origin): giọng Azure + chấm phát âm.
 * Chỉ bật khi app được phục vụ bên trong Shadowly và user đã đăng nhập (GET /api/auth/session có user).
 * Ở chỗ khác (file://, link claude.ai) mọi thứ tự quay về API trình duyệt. */
(function () {
  const E = window.EFPD;
  const { h, icon, toast } = E.ui;
  const S = () => E.store.state;
  const LIMIT = 300; // SENTENCE_MAX_CHARS của Shadowly
  const MAX_REC_MS = 30000; // MAX_RECORDING_MS của Shadowly
  const WEAK = 60; // WEAK_SCORE_THRESHOLD

  E.backend = { ok: false, user: null, checked: false, ai: null };
  E.AZURE_VOICES = [
    ["en-US-JennyNeural", "Jenny · US"], ["en-US-GuyNeural", "Guy · US"], ["en-GB-SoniaNeural", "Sonia · UK"], ["en-GB-RyanNeural", "Ryan · UK"],
    ["en-AU-NatashaNeural", "Natasha · AU"], ["en-AU-WilliamNeural", "William · AU"], ["en-CA-ClaraNeural", "Clara · CA"], ["en-CA-LiamNeural", "Liam · CA"],
  ];
  const accentOf = (voiceId) => voiceId.slice(0, 5);

  E.detectBackend = async function () {
    if (location.protocol === "file:" || E.inFrame) { E.backend.checked = true; return; }
    try {
      const r = await fetch("/api/auth/session", { credentials: "same-origin", headers: { Accept: "application/json" } });
      const ct = r.headers.get("content-type") || "";
      if (r.ok && ct.includes("json")) { const j = await r.json(); if (j && j.user) E.backend = { ok: true, user: j.user, checked: true }; }
    } catch (e) {}
    E.backend.checked = true;
    if (E.backend.ok) {
      try { const r = await fetch("/api/learn/ai", { credentials: "same-origin" }); if (r.ok) E.backend.ai = (await r.json()).provider || null; } catch (e) {}
      S().settings.ttsEngine ||= "azure"; S().settings.azureVoice ||= "en-US-JennyNeural";
      S().settings.shadowlyUrl = location.origin;
    }
  };

  /* ───────── Đồng bộ tiến độ với tài khoản Shadowly (Cloudflare D1) ───────── */
  const progressOf = (st) => (st && typeof st === "object" ? ((st.activeDays || []).length + Object.keys(st.lessons || {}).length) : 0);
  let syncTimer = null, syncing = false;
  async function pushLearn() {
    const updatedAt = E.store.updatedAt;
    if (!E.backend.ok || !updatedAt || syncing) return;
    syncing = true;
    try {
      await fetch("/api/data/docs/learn", { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: E.store.state, updatedAt }) });
    } catch (e) { /* mất mạng: lần sửa sau hoặc lần mở sau sẽ gửi lại */ }
    finally { syncing = false; }
  }
  E.syncLearnSoon = () => { if (!E.backend.ok) return; clearTimeout(syncTimer); syncTimer = setTimeout(pushLearn, 3000); };
  window.addEventListener("online", () => E.syncLearnSoon());
  /** Lúc mở app: lấy bản trên tài khoản nếu mới hơn, không thì gửi bản trên máy lên. */
  E.syncLearn = async function () {
    if (!E.backend.ok) return;
    try {
      const r = await fetch("/api/data/docs/learn", { credentials: "same-origin" });
      if (!r.ok) return;
      const remote = await r.json();
      const mine = E.store.updatedAt;
      const local = E.store.state;
      const takeRemote = remote && remote.updatedAt && remote.data && (mine
        ? remote.updatedAt > mine
        // Máy này chưa từng đồng bộ: giữ bản có nhiều tiến độ hơn.
        : progressOf(remote.data) >= progressOf(local));
      if (takeRemote) { E.store.replaceFromServer(remote.data, remote.updatedAt); E.applySettings && E.applySettings(); }
      else if (progressOf(local) > 0 || mine) {
        if (!mine) { try { localStorage.setItem("efpd:syncMeta", JSON.stringify({ updatedAt: new Date().toISOString() })); } catch (e) {} }
        if (!remote.updatedAt || E.store.updatedAt > remote.updatedAt) await pushLearn();
      }
    } catch (e) { /* mất mạng: dùng bản trên máy */ }
  };

  async function api(path, init) {
    const r = await fetch(path, { credentials: "same-origin", ...init });
    const body = await r.json().catch(() => null);
    if (r.status === 401) throw new Error("Phiên đăng nhập đã hết. Tải lại trang để đăng nhập lại.");
    if (!r.ok) throw new Error((body && body.error) || "Có lỗi xảy ra. Thử lại nhé.");
    return body;
  }

  /* ───────── AI (Claude / OpenAI qua /api/learn/ai) ───────── */
  E.aiReady = () => E.backend.ok && !!E.backend.ai;
  E.aiName = (p) => ({ claude: "Claude", openai: "OpenAI" }[p || E.backend.ai] || "AI");
  E.ai = (task, payload) => api("/api/learn/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task, ...payload }) });
  /** Tóm tắt profile gửi kèm prompt (chỉ thông tin người học đã xác nhận). */
  E.profileBrief = () => {
    const p = E.store.profile(); const pick = (k) => (Array.isArray(p[k]) ? p[k].join(", ") : p[k]) || "";
    return [["Role", "role"], ["Years", "years"], ["Previous role", "previousRole"], ["Education", "education"], ["Industries", "industries"], ["Strengths", "strengths"], ["Experience", "experience"], ["Design System & AI", "designSystem"]]
      .map(([l, k]) => (pick(k) ? `${l}: ${pick(k)}` : null)).filter(Boolean).concat(`Projects: ${E.projects.map((x) => x.name).join(", ")}`).join("\n").slice(0, 780);
  };

  /* ───────── Azure TTS (thay speech.speak khi bật) ───────── */
  const cache = new Map(); // `${voice}|${text}` → objectURL
  let current = null; let token = 0;
  function chunks(text) {
    const out = []; let buf = "";
    for (const s of E.text.splitSentences(text)) {
      if ((buf + " " + s).trim().length > LIMIT) { if (buf) out.push(buf); buf = s.length > LIMIT ? s.slice(0, LIMIT) : s; }
      else buf = (buf + " " + s).trim();
    }
    if (buf) out.push(buf);
    return out;
  }
  async function urlFor(text, voice) {
    const k = voice + "|" + text;
    if (cache.has(k)) return cache.get(k);
    const res = await api("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, voiceId: voice }) });
    const bin = atob(res.audioBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: res.mimeType || "audio/mpeg" }));
    cache.set(k, url); return url;
  }
  const browserSpeak = E.speech.speak; const browserStop = E.speech.stop;
  E.speech.speak = function (text, opts = {}) {
    const st = S().settings;
    if (!E.backend.ok || st.ttsEngine !== "azure") return browserSpeak(text, opts);
    E.speech.stop(); const my = ++token; const voice = st.azureVoice || "en-US-JennyNeural";
    const parts = chunks(text); let i = 0;
    const done = () => { if (my === token) { current = null; opts.onend && opts.onend(); } };
    const next = async () => {
      if (my !== token) return;
      if (i >= parts.length) return done();
      try {
        const url = await urlFor(parts[i++], voice);
        if (my !== token) return;
        const a = new Audio(url); a.playbackRate = opts.rate || st.rate || 1; current = a;
        a.onended = next; a.onerror = next; await a.play();
      } catch (e) {
        if (my !== token) return;
        toast("Giọng Azure lỗi (" + e.message + "). Chuyển sang giọng trình duyệt.", "error");
        browserSpeak(parts.slice(i - 1).join(" "), opts);
      }
    };
    next();
  };
  E.speech.stop = function () { token++; if (current) { current.pause(); current = null; } browserStop(); };

  /* ───────── WAV 16 kHz mono (giống src/lib/audio/wav.ts của Shadowly) ───────── */
  async function toWav16k(blob) {
    const ctx = new AudioContext(); let dec;
    try { dec = await ctx.decodeAudioData(await blob.arrayBuffer()); } finally { ctx.close(); }
    const rate = 16000; const len = Math.max(1, Math.ceil(dec.duration * rate));
    const off = new OfflineAudioContext(1, len, rate); const src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
    const samples = (await off.startRendering()).getChannelData(0);
    const buf = new ArrayBuffer(44 + samples.length * 2); const v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, samples.length * 2, true);
    let o = 44; for (const x of samples) { const c = Math.max(-1, Math.min(1, x)); v.setInt16(o, c < 0 ? c * 0x8000 : c * 0x7fff, true); o += 2; }
    return new Blob([buf], { type: "audio/wav" });
  }

  /* ───────── Chấm phát âm ───────── */
  E.canAssess = () => E.backend.ok;
  E.MAX_REC_MS = MAX_REC_MS;
  /** Chấm 1 câu: render kết quả vào `box`, lưu vào state.pron. */
  /** Gửi bản ghi đi chấm, lưu vào state.pron. Trả { res, score, weak }. */
  E.assessRaw = async function (blob, referenceText, key) {
    if (referenceText.length > LIMIT) throw new Error("Câu dài quá 300 ký tự nên không chấm được — hãy luyện từng câu.");
    const wav = await toWav16k(blob);
    const form = new FormData(); form.append("audio", wav, "recording.wav"); form.append("referenceText", referenceText); form.append("accent", accentOf(S().settings.azureVoice || "en-US-JennyNeural"));
    const res = await api("/api/assess", { method: "POST", body: form });
    const weak = res.words.filter((w) => w.errorType !== "None" || w.accuracy < WEAK).map((w) => w.word);
    const score = Math.round(res.scores.pronunciation);
    (S().pron ||= []).push({ at: new Date().toISOString(), key, text: referenceText, score, scores: res.scores, weak });
    if (S().pron.length > 500) S().pron.splice(0, S().pron.length - 500);
    E.store.activity();
    return { res, score, weak };
  };
  E.assess = async function (box, blob, referenceText, key) {
    if (!E.backend.ok) return;
    if (referenceText.length > LIMIT) { box.replaceChildren(h("p", { class: "small muted" }, "Câu dài quá 300 ký tự nên không chấm được — hãy luyện từng câu.")); return; }
    box.replaceChildren(h("p", { class: "small muted assess-loading", role: "status" }, "Đang chấm phát âm…"));
    try {
      const { res } = await E.assessRaw(blob, referenceText, key);
      box.replaceChildren(E.assessView(res, referenceText));
    } catch (e) {
      box.replaceChildren(h("p", { class: "small", role: "alert" }, h("span", { class: "wrong" }, "Không chấm được: " + e.message)));
    }
  };
  const tone = (n) => (n >= 80 ? "good" : n >= WEAK ? "mid" : "low");
  E.assessView = function (res, ref) {
    const sc = res.scores; const total = Math.round(sc.pronunciation);
    const crit = [["Chính xác", sc.accuracy], ["Trôi chảy", sc.fluency], ["Đầy đủ", sc.completeness], ["Ngữ điệu", sc.prosody]].filter(([, v]) => v != null);
    const weak = res.words.filter((w) => w.errorType !== "None" || w.accuracy < WEAK);
    return h("div", { class: "assess" },
      h("div", { class: "assess-top" }, h("span", { class: "score score-" + tone(total), "aria-label": `Điểm tổng ${total}/100` }, total),
        h("div", { class: "crit" }, crit.map(([l, v]) => h("span", { class: "small" }, `${l} `, h("strong", null, Math.round(v)))))),
      h("p", { class: "words en" }, res.words.map((w) => [h("span", { class: "w w-" + (w.errorType === "Omission" ? "omit" : tone(w.accuracy)), title: `${Math.round(w.accuracy)}/100${w.errorType !== "None" ? " · " + w.errorType : ""}${w.phonemes?.length ? " · " + w.phonemes.map((p) => `${p.phoneme} ${Math.round(p.score)}`).join(" ") : ""}` }, w.word), " "])),
      weak.length ? h("p", { class: "small" }, "Từ cần luyện lại: ", weak.slice(0, 6).map((w) => h("button", { type: "button", class: "chip", title: "Nghe từ này", onclick: () => E.speech.speak(w.word, { rate: 0.75 }) }, w.word))) : h("p", { class: "small good" }, "Không có từ nào dưới ngưỡng. Tốt lắm!"),
      total < 70 && h("p", { class: "small muted" }, "Dưới 70 điểm — nghe lại mẫu ở 0.75x rồi thử lại nhé."),
      h("p", { class: "small muted" }, "Điểm do AI nghe và chấm nên có thể dao động nhẹ giữa các lần."));
  };

  /** Modal luyện đọc một đoạn (đáp án mẫu…) từng câu, có chấm điểm. */
  E.readAloud = function (title, text, keyPrefix) {
    const lines = E.text.splitSentences(text).map((en) => ({ en }));
    E.ui.modal(title, () => h("div", { class: "stack" },
      h("p", { class: "small muted" }, E.backend.ok ? "Nghe mẫu → ghi âm từng câu → xem điểm và từ cần sửa." : "Nghe mẫu → ghi âm → nghe lại. (Chấm phát âm có khi mở app trong Shadowly.)"),
      h("div", { class: "row" }, E.rateControl()),
      h("div", { class: "shadow-list" }, lines.map((l, i) => E.shadowLine(l, `${keyPrefix}:${i}`)))));
  };

  /* ───────── Thống kê phát âm (Progress) ───────── */
  E.pronStats = function () {
    const p = S().pron || [];
    if (!p.length) return null;
    const recent = p.slice(-20); const avg = Math.round(recent.reduce((a, x) => a + x.score, 0) / recent.length);
    const counts = {}; p.slice(-200).forEach((x) => x.weak.forEach((w) => { const k = w.toLowerCase().replace(/[^a-z'/-]/g, ""); if (k) counts[k] = (counts[k] || 0) + 1; }));
    const weakTop = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
    return { n: p.length, avg, weakTop };
  };
})();
