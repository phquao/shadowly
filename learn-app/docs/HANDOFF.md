# Handoff — tiếp tục từ phiên claude.ai (27/11/2026)

Tài liệu này để Claude Code nắm ngữ cảnh khi tiếp tục dự án. Đọc kèm `learn-app/CLAUDE.md` (quy ước bắt buộc), `learn-app/PRD.md`, `learn-app/LEARNING_ROADMAP.md`.

## Người dùng & cách làm việc
- UI/UX Designer, tự học English Speaking để phỏng vấn / giao tiếp công việc.
- **Trả lời bằng tiếng Việt**, ngắn gọn, chuyên nghiệp; báo tiến độ từng bước; hỏi lại khi mơ hồ; nói rõ khi không chắc.
- **Quy trình bắt buộc: mockup trước, code sau** (chi tiết trong `learn-app/CLAUDE.md`). Chỉ code khi người dùng nói "OK, tiến hành code" / "APPROVED".
- Brainstorm thì đề xuất 3 mức: an toàn · ngược hướng · ngoài phạm vi.

## Sản phẩm
- Web học `learn-app/` (HTML/CSS/JS thuần, build 1 file) chạy trong Shadowly (Next.js 16) tại `/learn`, cần đăng nhập.
- Style đã chốt: **Option B · Cute học đường** (token trong `learn-app/CLAUDE.md`, mục UI).
- Mockup đã duyệt nằm trên canvas thiết kế (claude.ai artifact): https://claude.ai/artifact/RB6Z6wYuhQKQXx9iVYvAEy — trang "Option B · Tất cả tính năng": 1 · Home, 2 · Vocabulary (bảng, Import, Gợi ý AI), 3 · Grammar 3 cột (9 trạng thái/kích thước).
- Team agents: bản gốc ở `learn-app/agents/*.md`. Cài: `mkdir -p .claude/agents && cp learn-app/agents/*.md .claude/agents/`.

## Đã code (27/11) — khớp mockup đã duyệt
- `learn-app/src/styles.css` viết lại theo Option B; bỏ dark mode (Option B chỉ có giao diện sáng).
- `main.js`: menu EN + chú thích VI, logo Bubbi. Màn `/lesson/*` bật `body.focus`: ẩn sidebar, mở bằng nút ☰.
- `screens.js`: Home mới (bỏ "Ready to speak" & "Speaking check-in"; Weekly Roadmap có nút Bắt đầu học / Tiếp tục học / Bắt đầu / Sắp có). Khung bài học: breadcrumb (mobile rút gọn), header, thanh 6 bước EN + VI.
- `vocab.js` (mới): bảng từ vựng, ghi âm + chấm từng từ và câu ví dụ (sao: ≥85 ★3 · 70–84 ★2 · 50–69 ★1), Import hàng loạt 2 bước, Gợi ý từ bằng AI, xoá từ tự thêm. Mobile: bảng thành thẻ.
- `grammar.js` (mới): 3 cột — cấu trúc trong ngày | tab Lý thuyết/Ví dụ/Lỗi | bài tập (gợi ý, AI chấm 5 tiêu chí hoặc Tự đánh giá, luyện thêm, kết quả).
- `core.js`: schema **v2** (`customVocab`, `wordScores`, `grammar`) + migrate; helper `bubbi`, `stars`, `crumb`.
- `backend.js`: `E.ai()`, `E.aiReady()`, `E.assessRaw()`, phát hiện AI qua `GET /api/learn/ai`.
- Backend mới: `src/app/api/learn/ai/route.ts` + `src/lib/server/learn-ai/` — task `enrich | suggest | grade | generate`; Claude nếu có `ANTHROPIC_API_KEY`, không thì OpenAI (máy hiện chỉ có OpenAI key). Biến tuỳ chọn trong `.env.example`.

## Kiểm thử đã chạy (trong môi trường giả lập)
- `npm run build:learn`, `validate-content`, `tsc --noEmit`, `npm run lint` (0 lỗi): đạt.
- `learn-app/tests/optionb_test.py` (54 kiểm tra, cần `python3 tests/mock_server.py`) + `tests/smoke.py`: đạt. Test dùng Playwright + Chrome.
- **Chưa thử với API thật** (OpenAI/Azure) trên máy người dùng. Việc đầu tiên: `npm run dev` → mở `http://localhost:3000/learn` → Day 1: ghi âm một từ, Import vài từ, chấm 1 câu Ngữ pháp.

## Việc còn mở
1. Chạy thử với key thật, sửa lỗi nếu có.
2. Nội dung Ngữ pháp còn mỏng: dữ liệu chỉ có 1–2 cấu trúc/ngày, bài tập đang dùng câu dịch của buổi. Đề xuất viết thêm `formula`, `parts`, `usage`, `notes`, `compare`, `practice[]` cho từng pattern (schema v2 đã hỗ trợ, `grammar.js` tự hiển thị khi có) — giao agent `content-english`, cần người dùng duyệt mẫu trước.
3. Chờ người dùng quyết: có nâng cấp Next.js 16.4.3 theo cảnh báo bảo mật không.
4. Chưa commit git, chưa có git remote; deploy Vercel do người dùng tự làm (`npx vercel`, khai báo env, Google OAuth redirect).
5. Các màn khác (Shadowing, Sentence Building, Speaking, Review, Question Bank…) mới được đổi style qua CSS, chưa có mockup riêng — nếu muốn chỉnh bố cục thì mockup trước.

## Làm việc với 7 subagent (đã chốt: 1 chat chính + 7 subagent)

Người dùng chỉ nói chuyện với **chat chính**. Chat chính không tự làm hết mà giao việc cho subagent theo thứ tự, rồi báo lại cho người dùng sau mỗi bước.
Subagent không gọi được subagent khác, nên chat chính là người điều phối và chuyển kết quả giữa các role.

**Cài một lần** (ở gốc repo): `mkdir -p .claude/agents && cp learn-app/agents/*.md .claude/agents/` → mở `claude` → hỏi "Liệt kê các subagent trong dự án" để kiểm tra đủ 7 agent (lệnh `/agents` đã bị bỏ).
Sửa agent: sửa ở `learn-app/agents/` (bản gốc) rồi chạy lại lệnh cp.

### Luồng mặc định cho một tính năng
1. **pm-orchestrator** → kế hoạch vào `docs/plans/`.
2. **ba-analyst** → user story + acceptance criteria vào `docs/stories/`.
3. **ui-designer** (mockup/spec) ∥ **content-english** (nội dung, prompt) → `docs/design/`, `docs/prompts/`, `src/data/`.
4. ⛔ **Dừng, đưa mockup cho người dùng duyệt.** Chỉ đi tiếp khi người dùng nói "OK, tiến hành code".
5. **be-developer** → `src/app/api/`, `src/lib/server/`.
6. **fe-developer** → `learn-app/src/`.
7. **qa-tester** → báo cáo vào `docs/qa/`; lỗi quay lại FE/BE sửa rồi QA kiểm lại.
8. **ui-designer** review giao diện so với mockup (Design QA).

Việc nhỏ (sửa 1 lỗi, đổi 1 chữ) thì bỏ qua PM/BA, gọi thẳng role cần thiết.

### Trao đổi giữa các role (qua file)
| Role | Ghi vào | Đọc từ |
|---|---|---|
| pm-orchestrator | `learn-app/docs/plans/` | HANDOFF, PRD |
| ba-analyst | `learn-app/docs/stories/`, `PRD.md` | plans |
| ui-designer | `learn-app/docs/design/` | stories, canvas mockup |
| content-english | `learn-app/src/data/`, `learn-app/docs/prompts/` | stories |
| be-developer | `src/app/api/`, `src/lib/server/` | stories, design |
| fe-developer | `learn-app/src/` | stories, design, API |
| qa-tester | `learn-app/docs/qa/`, `learn-app/tests/` | stories, design, code |

### Câu mẫu người dùng có thể gõ trong chat chính
- "Làm tính năng X theo luồng mặc định" → chat chính bắt đầu từ pm-orchestrator.
- "Dùng agent qa-tester kiểm tra trang /learn Day 1" → gọi thẳng QA.
- "Dùng agent content-english viết mẫu nội dung Ngữ pháp cho Day 1 để mình duyệt" → việc mở số 2.
