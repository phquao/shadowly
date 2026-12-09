/* Shell: nav, theme, VI toggle, start router. */
(function () {
  const E = window.EFPD;
  const { h, icon } = E.ui;
  const NAV = [
    ["#/", "Dashboard", "Trang chủ"], ["#/roadmap", "Learning Roadmap", "Lộ trình 8 tuần", "/lesson"], ["#/review", "Today's Review", "Ôn tập hôm nay"],
    ["#/vocab", "Vocabulary", "Từ vựng"], ["#/grammar", "Grammar", "Ngữ pháp"], ["#/speaking", "Speaking Lab", "Phòng luyện nói"],
    ["#/questions", "Question Bank", "Ngân hàng câu hỏi"], ["#/portfolio", "My Portfolio", "Hồ sơ & dự án"], ["#/mock", "Mock Interview", "Phỏng vấn thử", "/checkin"],
    ["#/mistakes", "My Mistakes", "Sổ lỗi"], ["#/progress", "My Progress", "Tiến độ"], ["#/settings", "Settings", "Cài đặt"],
  ];
  E.applySettings = function () {
    const st = E.store.state.settings;
    document.documentElement.dataset.theme = "light"; // Option B chỉ có giao diện sáng
    document.body.classList.toggle("hide-vi", !st.showVi);
    const b = document.getElementById("vi-toggle"); if (b) { b.setAttribute("aria-pressed", String(st.showVi)); b.querySelector("span").textContent = st.showVi ? "VI: hiện" : "VI: ẩn"; }
  };

  function shell() {
    const dueBadge = h("span", { class: "nav-badge", id: "due-badge" });
    const nav = h("nav", { class: "nav", "aria-label": "Điều hướng chính" }, NAV.map(([href, en, viL, prefix]) => h("a", { href, "data-prefix": prefix || null }, h("span", { class: "nl" }, h("b", null, en), h("small", null, viL)), href === "#/review" ? dueBadge : null)));
    const side = h("aside", { class: "side", "aria-label": "Điều hướng chính" }, h("a", { class: "brand", href: "#/", "aria-label": "English for Product Designers — về trang chủ" }, E.ui.bubbi(48, 44), h("span", null, "English for", h("br"), "Product Designers")), nav,
      h("p", { class: "side-foot small" }, "Learn English through real design experience."));
    const viBtn = h("button", { id: "vi-toggle", class: "btn btn-sm", type: "button", title: "Ẩn/hiện tiếng Việt (phím V)", onclick: () => { E.store.state.settings.showVi = !E.store.state.settings.showVi; E.store.save(); E.applySettings(); } }, h("span", null, "VI"));
    const menuBtn = h("button", { class: "icon-btn menu-btn", type: "button", "aria-label": "Mở menu", onclick: () => document.body.classList.toggle("nav-open") }, icon("menu", 20));
    const top = h("header", { class: "topbar" }, menuBtn, h("span", { class: "top-title" }, "English for Product Designers"), h("div", { class: "top-slot", id: "top-slot" }), h("div", { class: "row nowrap" }, viBtn));
    document.body.replaceChildren(
      h("a", { class: "skip", href: "#main" }, "Bỏ qua tới nội dung"),
      h("div", { class: "layout" }, side, h("div", { class: "content" }, top, h("main", { id: "main", tabindex: "-1" }))),
      h("div", { class: "scrim", onclick: () => document.body.classList.remove("nav-open") }),
      h("div", { id: "toasts", class: "toasts", "aria-live": "polite" }));
    document.querySelector(".skip").onclick = (e) => { e.preventDefault(); document.getElementById("main").focus(); };
  }
  function paintBadge() { const b = document.getElementById("due-badge"); if (b) { const n = E.srs.due().length; b.textContent = n || ""; b.hidden = !n; } }
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "v" || e.key === "V") document.getElementById("vi-toggle")?.click();
  });
  function backendNav() {
    if (!E.backend.ok) return;
    const nav = document.querySelector(".nav");
    nav.appendChild(h("div", { class: "nav-sep" }));
    nav.appendChild(h("a", { href: "/", class: "nav-ext" }, h("span", { class: "nl" }, h("b", null, "Shadowly"), h("small", null, "Luyện đoạn tự do"))));
    nav.appendChild(h("a", { href: "/api/auth/signout", class: "nav-ext", onclick: () => { E.store.flush(); } }, h("span", { class: "nl" }, h("b", null, "Sign out"), h("small", null, `Đăng xuất${E.backend.user.name ? " · " + E.backend.user.name : ""}`))));
  }
  shell(); E.applySettings();
  window.addEventListener("hashchange", () => setTimeout(paintBadge));
  E.detectBackend().then(() => E.syncLearn()).finally(() => { backendNav(); E.start(); paintBadge(); });
})();
