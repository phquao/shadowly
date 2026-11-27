import sys, json
from playwright.sync_api import sync_playwright
import os
URL = "file://" + os.path.abspath("dist/index.html")  # chạy trong thư mục learn-app
os.makedirs("/tmp/shots", exist_ok=True)
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
    ctx = b.new_context(viewport={"width":1280,"height":900}, permissions=["microphone"])
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
    pg.on("console", lambda m: m.type=="error" and errs.append("console: "+m.text))
    pg.goto(URL); pg.wait_for_timeout(400)
    pg.screenshot(path="/tmp/shots/dash.png", full_page=True)
    routes = ["#/roadmap","#/lesson/d01","#/lesson/d01/grammar","#/lesson/d01/shadow","#/lesson/d01/build","#/lesson/d01/speak","#/lesson/d01/review","#/lesson/d06","#/lesson/d06/mock","#/lesson/d06/self","#/lesson/d20","#/review","#/vocab","#/grammar","#/speaking","#/questions","#/portfolio","#/mock","#/checkin","#/mistakes","#/progress","#/settings","#/nope"]
    for r in routes:
        pg.goto(URL+r); pg.wait_for_timeout(150)
        h1 = pg.locator("main h1").first.inner_text() if pg.locator("main h1").count() else "(no h1)"
        print(r, "→", h1)
    # Vocab step complete → SRS
    pg.goto(URL+"#/lesson/d01/vocab"); pg.wait_for_timeout(100)
    pg.get_by_role("button", name="Qua màn · Grammar").click(); pg.wait_for_timeout(300)
    st = pg.evaluate("JSON.parse(localStorage.getItem('efpd:state'))")
    print("srs items:", len(st["srs"]), "lesson:", st["lessons"]["d01"])
    # Order exercise
    pg.goto(URL+"#/lesson/d01/build"); pg.wait_for_timeout(100)
    ex = pg.locator(".ex").first
    for tok in ["I'm","a","UI/UX","designer","with","over","three","years","of","experience."]:
        ex.locator(".order-pool").get_by_role("button", name=tok, exact=True).first.click()
    ex.get_by_role("button", name="Check answer").click()
    print("order result:", ex.locator(".result strong").inner_text())
    # Fix exercise wrong
    fx = pg.locator(".ex").nth(3)
    fx.get_by_role("button", name="Check answer").click()
    print("fix result:", fx.locator(".result strong").inner_text(), "| diff:", fx.locator(".diff").inner_text())
    fx.get_by_role("button", name="Lưu vào sổ lỗi").click(); pg.wait_for_timeout(100)
    pg.locator(".modal").get_by_role("button", name="Lưu").click(); pg.wait_for_timeout(300)
    # fill
    fl = pg.locator(".ex").nth(2); fl.locator("select").select_option("about"); fl.get_by_role("button", name="Check answer").click()
    print("fill:", fl.locator(".result strong").inner_text())
    # translation
    tr = pg.locator(".ex").nth(6); tr.locator("textarea").fill("I'm a UI/UX designer with over three years of experience."); tr.get_by_role("button", name="Xem đáp án").click()
    print("keys:", tr.locator(".keys").inner_text().replace("\n"," "))
    pg.screenshot(path="/tmp/shots/build.png", full_page=True)
    # Speaking with fake mic
    pg.goto(URL+"#/lesson/d01/speak"); pg.wait_for_timeout(200)
    pg.get_by_role("button", name="Bắt đầu nói").click(); pg.wait_for_timeout(1500)
    pg.get_by_role("button", name="Dừng").click(); pg.wait_for_timeout(600)
    print("result card:", pg.locator(".result-card h4").inner_text(), "audio:", pg.locator(".result-card audio").count())
    pg.locator(".result-card textarea").fill("I am designer with three years experience")
    pg.screenshot(path="/tmp/shots/speak.png", full_page=True)
    # SRS review: force due
    pg.evaluate("() => { const s = EFPD.store.state; for (const k in s.srs) s.srs[k].due = '2000-01-01'; }")
    pg.goto(URL+"#/review"); pg.wait_for_timeout(200)
    print("review:", pg.locator(".flash .small.muted").first.inner_text())
    pg.get_by_role("button", name="Hiện đáp án").click(); pg.get_by_role("button", name="Good").click(); pg.wait_for_timeout(100)
    pg.screenshot(path="/tmp/shots/review.png")
    # Dashboard after
    pg.goto(URL+"#/"); pg.wait_for_timeout(200); pg.screenshot(path="/tmp/shots/dash2.png", full_page=True)
    # Export / reset / import
    with pg.expect_download() as d:
        pg.goto(URL+"#/progress"); pg.wait_for_timeout(100); pg.get_by_role("button", name="Export JSON").click()
    path = d.value.path(); data = json.load(open(path)); print("export lessons:", list(data["state"]["lessons"].keys()), "mistakes:", len(data["state"]["mistakes"]))
    pg.get_by_role("button", name="Xoá toàn bộ dữ liệu").click(); pg.wait_for_timeout(100)
    pg.locator(".modal").get_by_role("button", name="Xoá toàn bộ").click(); pg.wait_for_timeout(300)
    print("after reset:", pg.evaluate("JSON.parse(localStorage.getItem('efpd:state')).mistakes.length"))
    pg.goto(URL+"#/progress"); pg.wait_for_timeout(100)
    pg.locator("input[type=file]").set_input_files(path); pg.wait_for_timeout(400)
    print("after import:", pg.evaluate("JSON.parse(localStorage.getItem('efpd:state')).mistakes.length"))
    pg.screenshot(path="/tmp/shots/progress.png", full_page=True)
    pg.goto(URL+"#/questions"); pg.locator("details summary").first.click(); pg.wait_for_timeout(100); pg.screenshot(path="/tmp/shots/questions.png", full_page=True)
    pg.goto(URL+"#/lesson/d01/vocab"); pg.wait_for_timeout(100); pg.screenshot(path="/tmp/shots/vocab.png")
    pg.goto(URL+"#/lesson/d01/shadow"); pg.wait_for_timeout(100); pg.screenshot(path="/tmp/shots/shadow.png")
    pg.goto(URL+"#/roadmap"); pg.wait_for_timeout(100); pg.screenshot(path="/tmp/shots/roadmap.png")
    # mobile (Option B chỉ có giao diện sáng)
    m = b.new_context(viewport={"width":375,"height":800}, color_scheme="dark"); mp = m.new_page()
    mp.on("pageerror", lambda e: errs.append("m pageerror: "+str(e)))
    mp.goto(URL+"#/lesson/d01/build"); mp.wait_for_timeout(300); mp.screenshot(path="/tmp/shots/m_build.png", full_page=False)
    mp.goto(URL+"#/"); mp.wait_for_timeout(200); mp.screenshot(path="/tmp/shots/m_dash.png", full_page=True)
    mp.get_by_role("button", name="Mở menu").click(); mp.wait_for_timeout(300); mp.screenshot(path="/tmp/shots/m_nav.png")
    # shadowly link href
    pg.goto(URL+"#/lesson/d01/shadow"); pg.wait_for_timeout(100)
    print("shadowly href:", pg.locator(".shadow-line a").first.get_attribute("href")[:80])
    b.close()
print("ERRORS:", errs or "none")
