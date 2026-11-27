# Kiểm thử /learn với backend Shadowly THẬT (không mock): đăng nhập → Home → Day 1 Vocabulary (ghi âm + chấm 1 từ, TTS, Import 2 từ) → Grammar (AI chấm 1 câu).
# GỌI API THẬT (Azure + OpenAI) — tốn phí. Mỗi lần chạy: ~1 assess, ~1-2 tts, 1 enrich, 1 grade.
# Cần: dev server Shadowly ở BASE (mặc định http://localhost:3000), .env.local có AUTH_USERNAME/AUTH_PASSWORD, Playwright Python, Google Chrome.
# Chạy: python3 learn-app/tests/real_api_flow.py [--wav <file 16k mono wav có giọng nói>]
# Ảnh chụp: learn-app/docs/qa/screenshots/<ngày>/ ; kết quả JSON: in ra stdout dòng cuối "RESULT_JSON:".
import json, os, sys, time, datetime
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BASE = os.environ.get("BASE", "http://localhost:3000")
DAY = os.environ.get("QA_DAY", datetime.date.today().isoformat())
SHOTS = os.path.join(ROOT, "learn-app", "docs", "qa", "screenshots", DAY)
os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
WAV = sys.argv[sys.argv.index("--wav") + 1] if "--wav" in sys.argv else None


def env_creds():
    vals = {}
    with open(os.path.join(ROOT, ".env.local")) as f:
        for ln in f:
            ln = ln.strip()
            if not ln or ln.startswith("#") or "=" not in ln: continue
            k, v = ln.split("=", 1)
            vals[k.strip()] = v.strip().strip('"').strip("'")
    return vals.get("AUTH_USERNAME"), vals.get("AUTH_PASSWORD")


results, errs, net = [], [], []


def check(step, cond, msg, detail=""):
    results.append({"step": step, "ok": bool(cond), "msg": msg, "detail": str(detail)[:400]})
    print(("PASS " if cond else "FAIL ") + f"[{step}] {msg}" + (f" — {detail}" if detail else ""))


def shot(pg, name, full=True):
    pg.screenshot(path=os.path.join(SHOTS, name), full_page=full)


user, pw = env_creds()
if not user or not pw:
    print("Thiếu AUTH_USERNAME/AUTH_PASSWORD trong .env.local"); sys.exit(2)

args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"]
if WAV: args.append(f"--use-file-for-fake-audio-capture={WAV}")

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, headless=True, args=args)
    c = b.new_context(viewport={"width": 1440, "height": 900}, permissions=["microphone"])
    pg = c.new_page()
    pg.on("pageerror", lambda e: errs.append({"t": time.time(), "type": "pageerror", "text": str(e)}))
    pg.on("console", lambda m: m.type in ("error", "warning") and errs.append({"t": time.time(), "type": "console." + m.type, "text": m.text, "url": pg.url}))
    pending = []
    pg.on("requestfinished", lambda r: "/api/" in r.url and pending.append(r))
    pg.on("requestfailed", lambda r: "/api/" in r.url and net.append({"method": r.method, "url": r.url.replace(BASE, ""), "status": "FAILED", "err": r.failure}))

    def collect():
        while pending:
            req = pending.pop(0); u = req.url
            entry = {"method": req.method, "url": u.replace(BASE, ""), "status": None, "ms": None}
            try:
                tm = req.timing; entry["ms"] = round(tm["responseEnd"]) if tm and tm.get("responseEnd", -1) >= 0 else None
            except Exception: pass
            if req.method == "POST" and "learn/ai" in u:
                try: entry["task"] = json.loads(req.post_data).get("task")
                except Exception: pass
            try:
                r = req.response(); entry["status"] = r.status
                if req.method == "POST":
                    body = r.json()
                    if "learn/ai" in u: entry["body"] = body
                    elif "assess" in u: entry["body"] = {"scores": body.get("scores"), "words": [{"w": w.get("word"), "acc": w.get("accuracy"), "err": w.get("errorType")} for w in body.get("words", [])]}
                    elif "tts" in u: entry["body"] = {"mimeType": body.get("mimeType"), "audioLen": len(body.get("audioBase64") or "")}
                    if r.status >= 400: entry["body"] = body
            except Exception as e:
                entry["bodyErr"] = str(e)[:200]
            net.append(entry)
        return net

    # ── 1. Đăng nhập → /learn → Home
    pg.goto(BASE + "/learn"); pg.wait_for_load_state("networkidle")
    check("1", "/login" in pg.url, "Chưa đăng nhập: /learn chuyển về /login", pg.url.replace(BASE, ""))
    pg.fill("input[name=username]", user); pg.fill("input[name=password]", pw)
    pg.click("button[type=submit]")
    pg.wait_for_url("**/learn**", timeout=20000); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(1500)
    check("1", "/learn" in pg.url, "Đăng nhập xong quay lại /learn", pg.url.replace(BASE, ""))
    check("1", pg.evaluate("!!(window.EFPD && EFPD.backend && EFPD.backend.ok)"), "Phát hiện backend Shadowly (session có user)")
    prov = pg.evaluate("EFPD.backend.ai")
    check("1", prov == "openai", "GET /api/learn/ai báo provider = openai", prov)
    pg.evaluate("localStorage.removeItem('efpd:state')"); pg.reload(); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(1500)
    h1 = pg.locator("main h1").first.inner_text() if pg.locator("main h1").count() else ""
    check("1", h1 == "Dashboard", "Home có tiêu đề Dashboard", h1)
    rows = pg.locator(".week-row")
    check("1", rows.count() == 8, "Weekly Roadmap 8 dòng", rows.count())
    check("1", rows.nth(0).get_by_role("link", name="Bắt đầu học").count() == 1, "W1 có nút Bắt đầu học (state mới)")
    home_errs = [e for e in errs if "fonts.g" not in e["text"]]
    check("1", not [e for e in home_errs if e["type"] in ("pageerror", "console.error")], "Home không có lỗi console", home_errs)
    shot(pg, "01-home.png")

    # ── 2. Day 1 · Vocabulary
    rows.nth(0).get_by_role("link", name="Bắt đầu học").click(); pg.wait_for_timeout(1200)
    check("2", "#/lesson/d01/vocab" in pg.url, "Mở Day 1 · Vocabulary", pg.url.replace(BASE, ""))
    check("2", pg.locator(".vtable tbody tr").count() == 8, "Bảng 8 từ có sẵn", pg.locator(".vtable tbody tr").count())
    shot(pg, "02-vocab-initial.png")

    # 2-TTS: bấm nghe từ đầu tiên
    n_tts0 = len([x for x in collect() if x["url"].startswith("/api/tts")])
    r0 = pg.locator(".vtable tbody tr").first
    r0.get_by_role("button", name="Nghe phát âm a UI/UX designer").click(); pg.wait_for_timeout(4000)
    tts = [x for x in collect() if x["url"].startswith("/api/tts")][n_tts0:]
    check("2-TTS", tts and tts[0]["status"] == 200, "Bấm nghe → POST /api/tts 200", tts[:1])

    # 2a: ghi âm 1 từ
    mic = r0.locator(".pron .icon-btn").first
    bg = lambda: mic.evaluate("e => getComputedStyle(e).backgroundColor")
    bg_before = bg()
    mic.click()
    try: pg.wait_for_selector(".vtable tbody tr:first-child .pron .icon-btn[aria-label='Dừng ghi âm']", timeout=5000)
    except Exception: pass
    pg.mouse.move(0, 0); pg.wait_for_timeout(300)
    mic = pg.locator(".vtable tbody tr").first.locator(".pron .icon-btn").first
    bg_rec = mic.evaluate("e => getComputedStyle(e).backgroundColor")
    lbl_rec = mic.get_attribute("aria-label")
    shot(pg, "03-vocab-recording.png", full=False)
    pg.wait_for_timeout(2300)
    n_as0 = len([x for x in collect() if x["url"].startswith("/api/assess")])
    mic.click()
    timeline = []
    for _ in range(60):  # tối đa 30 s
        pg.wait_for_timeout(500)
        txt = pg.locator(".vtable tbody tr").first.locator(".pron-info").inner_text().replace("\n", " ")
        timeline.append(txt)
        if "Đang chấm" not in txt: break
    print("PRON TIMELINE:", timeline[:4], "...", timeline[-1:], len(timeline))
    pg.wait_for_timeout(500)
    r0 = pg.locator(".vtable tbody tr").first
    mic = r0.locator(".pron .icon-btn").first
    bg_after = mic.evaluate("e => getComputedStyle(e).backgroundColor")
    assess = [x for x in collect() if x["url"].startswith("/api/assess")][n_as0:]
    check("2a", assess and assess[0]["status"] == 200, "POST /api/assess 200", assess[:1])
    check("2a", bg_before == "rgb(255, 255, 255)", "Mic trắng trước khi luyện", bg_before)
    check("2a", bg_rec == "rgb(255, 180, 162)", "Mic peach #ffb4a2 khi đang ghi", f"{bg_rec} · aria-label={lbl_rec}")
    check("2a", bg_after == "rgb(191, 240, 216)", "Mic mint sau khi chấm", bg_after)
    star_n = r0.locator(".pron .stars").count()
    pron_txt = r0.locator(".pron-info").inner_text()
    st = pg.evaluate("JSON.parse(localStorage.getItem('efpd:state'))")
    ws = (st.get("wordScores") or {}).get("v-uiux-designer", {}).get("word")
    api_score = round(assess[0]["body"]["scores"]["pronunciation"]) if assess and assess[0].get("body", {}).get("scores") else None
    check("2a", star_n == 1, "Hiện sao sau khi chấm", pron_txt.replace("\n", " | "))
    check("2a", ws and ws.get("score") is not None and ws.get("score") == api_score, "wordScores.v-uiux-designer.word.score = điểm API", f"state={ws} api={api_score}")
    stars_lbl = r0.locator(".pron .stars").first.get_attribute("aria-label") if star_n else None
    check("2a", True, "Nhãn sao (aria-label)", stars_lbl)
    done_txt = pg.locator(".vstats .stat").nth(1).inner_text().replace("\n", " ")
    check("2a", done_txt.startswith("Đã luyện") and "1/8" in done_txt.replace(" ", ""), "Ô 'Đã luyện' = 1/8", done_txt)
    shot(pg, "04-vocab-scored.png")

    # 2b: Import 2 từ
    pg.get_by_role("button", name="Import từ vựng").click(); pg.wait_for_timeout(400)
    shot(pg, "05-import-step1.png", full=False)
    pg.locator(".modal textarea").fill("affordance\nwireframe")
    n_ai0 = len([x for x in collect() if x["url"].startswith("/api/learn/ai")])
    pg.get_by_role("button", name="Xử lý 2 từ →").click()
    try:
        pg.wait_for_selector(".modal .rtable", timeout=60000)
    except Exception: pass
    pg.wait_for_timeout(500)
    enr = [x for x in collect() if x["url"].startswith("/api/learn/ai") and x.get("method") == "POST"][0:]
    enr = [x for x in enr if x.get("task") == "enrich"]
    check("2b", enr and enr[-1]["status"] == 200, "POST /api/learn/ai task=enrich 200", {k: enr[-1].get(k) for k in ("status", "ms")} if enr else collect()[-3:])
    if enr: print("ENRICH BODY:", json.dumps(enr[-1].get("body"), ensure_ascii=False)[:1500])
    shot(pg, "06-import-step2.png", full=False)
    m_rows = pg.locator(".modal .rtable tbody tr")
    check("2b", m_rows.count() == 2, "Bước 2: 2 dòng", m_rows.count())
    check("2b", pg.locator(".modal").get_by_text("AI điền", exact=True).count() == 2, "Bước 2: nhãn 'AI điền' cho nghĩa", pg.locator(".modal").get_by_text("AI điền", exact=True).count())
    check("2b", pg.locator(".modal .rtable .ipa").count() == 2, "Bước 2: có IPA cho 2 từ")
    hdr = pg.locator(".modal .tag.tag-alt").first.inner_text() if pg.locator(".modal .tag.tag-alt").count() else ""
    check("2b", "OpenAI" in hdr, "Bước 2 ghi provider OpenAI", hdr)
    pg.get_by_role("button", name="Thêm 2 từ vào bài").click(); pg.wait_for_timeout(800)
    vrows = pg.locator(".vtable tbody tr")
    check("2b", vrows.count() == 10, "Sau import: bảng 10 dòng", vrows.count())
    last2 = [vrows.nth(i).inner_text().replace("\n", " | ") for i in (8, 9)]
    check("2b", all(pg.locator(".vtable tbody tr").nth(i).locator(".ipa").count() == 1 for i in (8, 9)), "Từ import có IPA trong bảng", last2)
    ai_tag_table = sum(vrows.nth(i).get_by_text("AI điền").count() for i in (8, 9))
    check("2b", ai_tag_table >= 2, "Bảng từ vựng: từ import có nhãn 'AI điền' (CLAUDE.md: nội dung AI tạo phải ghi nhãn)", f"số nhãn AI điền trong bảng = {ai_tag_table}; tag thực tế: " + " / ".join(vrows.nth(i).locator('.src-tag').all_inner_texts().__str__() for i in (8, 9)))
    st = pg.evaluate("JSON.parse(localStorage.getItem('efpd:state'))")
    cv = (st.get("customVocab") or {}).get("d01", [])
    check("2b", len(cv) == 2 and all(x.get("aiFilled") and x.get("ipa") and x.get("vi") for x in cv), "customVocab.d01 có 2 từ aiFilled, có ipa/vi", [{k: x.get(k) for k in ("id", "en", "ipa", "stress", "vi", "aiFilled", "source")} for x in cv])
    shot(pg, "07-vocab-after-import.png")

    # Kích thước vùng bấm & aria-label icon button (màn Vocabulary)
    small = pg.evaluate("""() => [...document.querySelectorAll('main button, main a')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); const a = getComputedStyle(e, '::after'); const hit = a.content !== 'none' && a.position === 'absolute'; /* vùng bấm = max(khung nút, lớp ::after mở rộng) */ return { cls: e.className, lbl: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30), w: Math.round(Math.max(r.width, hit ? parseFloat(a.width) || 0 : 0)), h: Math.round(Math.max(r.height, hit ? parseFloat(a.height) || 0 : 0)) }; }).filter(x => x.w < 44 || x.h < 44)""")
    by = {}
    for s in small:
        k = f"{s['cls']} {s['w']}x{s['h']}"; by.setdefault(k, []).append(s["lbl"])
    check("2-a11y", not small, "Vùng bấm ≥ 44px trên màn Vocabulary", {k: (len(v), v[:3]) for k, v in by.items()})
    nolbl = pg.evaluate("""() => [...document.querySelectorAll('button, a')].filter(e => e.offsetParent && !e.textContent.trim() && !e.getAttribute('aria-label') && !e.getAttribute('title')).map(e => e.outerHTML.slice(0, 120))""")
    check("2-a11y", not nolbl, "Icon button đều có aria-label", nolbl[:5])

    # ── 3. Grammar
    pg.get_by_role("button", name="Qua màn · Grammar").click(); pg.wait_for_timeout(1500)
    check("3", "#/lesson/d01/grammar" in pg.url, "Sang bước Grammar", pg.url.replace(BASE, ""))
    shot(pg, "08-grammar-initial.png")
    q = pg.evaluate("(() => { const l = EFPD.lessons[0]; return l.translation[0]; })()")
    pg.locator(".qcard textarea").fill("I work as product designer.")
    n_ai1 = len([x for x in collect() if x.get("task") == "grade"])
    pg.get_by_role("button", name="Kiểm tra").click()
    try:
        pg.wait_for_selector(".fb", timeout=60000)
    except Exception: pass
    pg.wait_for_timeout(500)
    grade = [x for x in collect() if x.get("task") == "grade"][n_ai1:]
    check("3", grade and grade[0]["status"] == 200, "POST /api/learn/ai task=grade 200", {k: grade[0].get(k) for k in ("status", "ms")} if grade else collect()[-3:])
    if grade: print("GRADE BODY:", json.dumps(grade[0].get("body"), ensure_ascii=False)[:1500])
    fb = pg.locator(".fb").first
    fb_txt = fb.inner_text().replace("\n", " | ") if fb.count() else ""
    check("3", fb.count() == 1 and pg.get_by_text("Chấm bởi OpenAI").count() >= 1, "UI hiện verdict + 'Chấm bởi OpenAI'", fb_txt[:300])
    check("3", pg.locator(".crit-row").count() == 5, "Hiện 5 tiêu chí", pg.locator(".crit-row").count())
    st = pg.evaluate("JSON.parse(localStorage.getItem('efpd:state'))")
    g = st.get("grammar") or {}
    atts = [a for gp in g.values() for a in (gp.get("answers") or {}).values()]
    check("3", atts and atts[0].get("by") == "ai" and atts[0].get("verdict") in ("correct", "partial", "wrong") and atts[0].get("provider") == "openai", "state.grammar lưu verdict by=ai, provider=openai", atts[:1])
    shot(pg, "09-grammar-graded.png")
    small = pg.evaluate("""() => [...document.querySelectorAll('main button, main a')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); const a = getComputedStyle(e, '::after'); const hit = a.content !== 'none' && a.position === 'absolute'; /* vùng bấm = max(khung nút, lớp ::after mở rộng) */ return { cls: e.className, lbl: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30), w: Math.round(Math.max(r.width, hit ? parseFloat(a.width) || 0 : 0)), h: Math.round(Math.max(r.height, hit ? parseFloat(a.height) || 0 : 0)) }; }).filter(x => x.w < 44 || x.h < 44)""")
    by = {}
    for s in small:
        k = f"{s['cls']} {s['w']}x{s['h']}"; by.setdefault(k, []).append(s["lbl"])
    check("3-a11y", not small, "Vùng bấm ≥ 44px trên màn Grammar", {k: (len(v), v[:3]) for k, v in by.items()})
    nolbl = pg.evaluate("""() => [...document.querySelectorAll('button, a')].filter(e => e.offsetParent && !e.textContent.trim() && !e.getAttribute('aria-label') && !e.getAttribute('title')).map(e => e.outerHTML.slice(0, 120))""")
    check("3-a11y", not nolbl, "Icon button đều có aria-label", nolbl[:5])
    collect(); b.close()

print("\nNETWORK (/api/*):")
for x in net:
    print(" ", x.get("method"), x.get("url"), x.get("task", ""), x.get("status"), f"{x.get('ms')} ms")
print("\nCONSOLE/PAGE ERRORS:")
for e in errs: print(" ", e["type"], e["text"][:300])
print("\nRESULT_JSON:" + json.dumps({"results": results, "net": [{k: v for k, v in x.items() if k != "body"} for x in net], "errs": errs}, ensure_ascii=False))
fails = [r for r in results if not r["ok"]]
print(f"\n{len(results) - len(fails)}/{len(results)} PASS")
