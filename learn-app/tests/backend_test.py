import json
from playwright.sync_api import sync_playwright
U = "http://127.0.0.1:8765/learn"; errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
    c = b.new_context(viewport={"width":1280,"height":900}, permissions=["microphone"]); pg = c.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: m.type=="error" and errs.append(m.text))
    pg.goto(U + "#/lesson/d01/shadow"); pg.wait_for_timeout(600)
    print("backend:", pg.evaluate("EFPD.backend.ok"), "nav ext:", pg.locator(".nav-ext").count())
    line = pg.locator(".shadow-line").first
    line.get_by_role("button", name="Nghe câu mẫu").click(); pg.wait_for_timeout(800)
    line.get_by_role("button", name="Ghi âm giọng bạn").click(); pg.wait_for_timeout(1500)
    line.get_by_role("button", name="Dừng ghi âm").click(); pg.wait_for_timeout(2500)
    print("assess:", line.locator(".assess").inner_text()[:200].replace("\n"," | "))
    print("log:", json.dumps(pg.evaluate("fetch('/log').then(r=>r.json())"))[:400])
    line.screenshot(path="/tmp/shots/assess_line.png")
    pg.goto(U + "#/progress"); pg.wait_for_timeout(300)
    print("progress pron:", pg.locator("section", has_text="Phát âm").first.inner_text()[:160].replace("\n"," | "))
    pg.goto(U + "#/settings"); pg.wait_for_timeout(300); pg.screenshot(path="/tmp/shots/settings_be.png")
    b.close()
print("ERRORS:", errs or "none")
