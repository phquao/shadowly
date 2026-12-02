# CLAUDE.md — English for Product Designers

Quy ước phát triển cho website tự học English Speaking dành cho UI/UX & Product Designer.
Đặc tả gốc: `PRD.md`. Lộ trình: `LEARNING_ROADMAP.md`. Kế hoạch & schema: `docs/IMPLEMENTATION_PLAN.md`.

## Quy trình bắt buộc: mockup trước, code sau

Áp dụng cho MỌI tính năng mới hoặc thay đổi giao diện:
Requirements → UI/UX Mockup → Design Review → Revision → User Approval → Implementation → Testing → Design QA.

- Trong giai đoạn mockup: không sửa source code, không đổi data schema, không tích hợp API, không viết business logic.
- Không tự chuyển sang code sau khi xong mockup. Chỉ code khi người dùng nói rõ "OK, tiến hành code" hoặc "APPROVED".
- Mockup lưu trên canvas thiết kế (trang "Option B · Tất cả tính năng"); code phải khớp mockup đã duyệt. Chỗ nào code khác mockup (vì dữ liệu thật khác dữ liệu minh hoạ) thì báo lại.

## Sản phẩm

- Website học hằng ngày, không phải prototype. Mọi nút phải chạy thật; không placeholder thay bài học.
- Nguyên tắc nội dung: học qua kinh nghiệm thật, câu ngắn dễ nói, cụm từ trong ngữ cảnh, không học thuộc văn mẫu.
- Ba trọng tâm: Sentence Building, Speaking Reflex, Professional Storytelling.

## Stack

- Static web app, **không build framework**: HTML + CSS + JavaScript (ES2020, không dependency runtime). Được phục vụ bởi Shadowly tại `/learn`.
- Source tách lớp:
  - `src/data/*.js` — nội dung (lessons, question bank, profile, projects). Chỉ dữ liệu, không logic UI.
  - `src/app/*.js` — store, router, SRS, speech, backend Shadowly, các màn hình.
  - `src/styles.css` — design tokens + component styles.
- `node scripts/build.mjs` gộp toàn bộ thành `dist/index.html` một file (để publish link và mở offline).
- Chạy dev: mở `dist/index.html` sau khi build, hoặc `npx serve dist`.

## Dữ liệu & lưu trữ

- localStorage key `efpd:state`, có `schemaVersion` (hiện tại **2**). Đổi schema → tăng version + viết hàm migrate trong `core.js`.
- Schema v2 thêm:
  - `customVocab: { [lessonId]: Vocab[] }` — từ người học tự thêm (Import / Gợi ý AI). ID dạng `u-<slug>-<rand>`, `source: "import" | "ai"`, `aiFilled: boolean`.
  - `wordScores: { [vocabId]: { word?: Score, sentence?: Score } }` — điểm phát âm gần nhất của từ và câu ví dụ. `Score = { score, weak: string[], at }`.
  - `grammar: { [patternId]: { answers: { [itemId]: Attempt }, hints: { [itemId]: number }, startedAt, finishedAt } }` — bài tập Ngữ pháp. `Attempt = { text, verdict: "correct"|"partial"|"wrong"|"self", score?, by: "ai"|"self"|"match", feedback?, at }`. `match` = khớp nguyên văn một đáp án tham khảo (bỏ qua hoa/thường, dấu câu) → Đúng 100, không gọi AI.
- Không lưu audio trong localStorage. Bản ghi âm chỉ giữ trong bộ nhớ phiên (object URL), user xoá được.
- Export/Import JSON toàn bộ state ở màn My Progress.
- Bắt đầu từ 0. Không sinh tiến độ/điểm giả. Demo data (nếu có) phải gắn nhãn "Minh họa".

## Nội dung (khi viết thêm bài)

- ID cố định: lesson `d01`…`d48`, vocab `v-<slug>`, câu hỏi `q-<category>-<nn>`. Không đổi ID đã phát hành (SRS & tiến độ tham chiếu theo ID).
- Mỗi buổi thường: 6–8 cụm từ (EN, IPA giọng Mỹ, trọng âm, VI, ví dụ song ngữ), 1–2 grammar pattern (giải thích VI, ví dụ, lỗi thường gặp), 4–6 câu shadowing, 4–6 bài sentence building, 3–4 câu dịch (Basic/Advanced), 1 speaking task (talking points, cấu trúc, đáp án mẫu ẩn, 2–3 follow-up, checklist).
- Buổi review/mock: dùng `type: "review"`, gồm chuỗi câu hỏi phỏng vấn + follow-up, ít phần input.
- Cá nhân hoá bằng `profile.js` / `projects.js`. **Không tự thêm thành tích, số liệu, kết quả dự án chưa được xác nhận.** Khi cần số liệu, dùng chỗ trống dạng `[number]` để người học tự điền.
- Phân biệt mục tiêu dự kiến và kết quả đã đạt trong câu mẫu.

## Vị trí trong Shadowly

- App này nằm ở `learn-app/` trong repo Shadowly (Next.js). `npm run build` của Shadowly chạy `node learn-app/scripts/build.mjs --out ../public/learn/index.html` trước `next build`.
- Route `/learn` → rewrite sang `/learn/index.html` (next.config.ts). `/learn` đi qua `src/proxy.ts` nên cần đăng nhập.
- Không sửa tay `public/learn/index.html` — đó là file build.

## Speaking & AI

- `src/app/backend.js` tự phát hiện Shadowly: `GET /api/auth/session` có `user` → bật giọng Azure (`POST /api/tts`) và chấm phát âm (`POST /api/assess`, WAV 16 kHz mono, `referenceText` ≤ 300 ký tự, ghi âm ≤ 30 s).
- Không có Shadowly (file://, link claude.ai): TTS trình duyệt, MediaRecorder, Web Speech STT, transcript thủ công; nút Shadowly là deep link `?passage=`.
- Chỉ chấm phát âm câu có câu mẫu (shadowing, đọc đáp án mẫu). Câu trả lời tự do không có câu mẫu → không chấm tự động.
- Không chấm phát âm từ transcript. Không giả lập điểm AI. Điểm lưu ở `state.pron` (tối đa 500 lượt).
- Mọi API key ở backend Shadowly, không bao giờ ở frontend này.
- `POST /api/learn/ai` (Shadowly) — một route cho 4 việc: `enrich` (điền IPA/trọng âm/nghĩa/ví dụ cho từ import), `suggest` (gợi ý từ liên quan), `grade` (chấm câu dịch Ngữ pháp theo rubric), `generate` (tạo câu luyện thêm). Dùng Claude khi có `ANTHROPIC_API_KEY`, không thì OpenAI. Kết quả trả kèm `provider` để UI ghi "Chấm bởi …".
- Không có backend AI: Import vẫn thêm từ (đánh dấu "chưa có phiên âm"), Ngữ pháp chuyển sang **Tự đánh giá** so với đáp án tham khảo — ghi rõ nhãn, không hiển thị điểm giả.
- Nội dung AI tạo phải ghi nhãn "AI điền"/"AI tạo", người học sửa được; prompt cấm bịa thành tích, số liệu về người học.

## UI — Option B · Cute học đường

- Font: Baloo 2 (tiêu đề) + Nunito (nội dung). Màu chữ #23324d, phụ #46557a / #5f6d8c. Nền giấy ô ly #eef6ff, kẻ #dbe9fb 24px.
- Pastel: sky #bfe0ff · butter #ffe59a · mint #bff0d8 · peach #ffd3c2 · highlight trọng âm #fff1b8 · sao #ffc83d. **Không dùng tím.** Không dùng emoji làm icon.
- Viền 2px #23324d, bóng cứng `0 4px 0 #23324d`, bo 14–24px. Spacing theo lưới 4/8/12/16/24/32. Vùng bấm ≥ 44px.
- Mic: trắng (chưa luyện) → peach #ffb4a2 (đang ghi) → mint (đã luyện). Số thứ tự đứng thẳng.
- Nhãn chính tiếng Anh, chú thích tiếng Việt nhỏ bên dưới (thanh 6 bước, menu).
- Màn học có breadcrumb `Home › Week n · Day n: … › Bước`; logo Bubbi về Home.
- Desktop-first, responsive tablet/mobile; ít animation, tôn trọng `prefers-reduced-motion`.
- Toggle hiện/ẩn tiếng Việt, đáp án, transcript.
- Truy cập bàn phím, `aria-label` cho icon button, focus ring rõ.
- Mỗi màn hình có trạng thái empty/error rõ ràng.

## Kiểm thử trước khi bàn giao

1. `node scripts/build.mjs` không lỗi; `node scripts/validate-content.mjs` pass (ID trùng, field thiếu, đáp án sentence building khớp token).
2. Mở bằng trình duyệt: học trọn 1 buổi, check answer, bookmark, SRS review, ghi lỗi, export → xoá → import khôi phục.
3. Kiểm tra mobile 375px và dark mode.

## Team agents (`.claude/agents/` ở gốc repo Shadowly — bản gốc lưu ở `learn-app/agents/`)

| Agent | Vai trò | Được sửa |
|---|---|---|
| `pm-orchestrator` | Chia việc, thứ tự, tiêu chí "xong" | `learn-app/docs/plans/` |
| `ba-analyst` | User story, acceptance criteria, edge case | `learn-app/docs/stories/`, PRD |
| `ui-designer` | Spec màn hình, token Option B, review UI | `learn-app/docs/design/` (CSS khi được giao) |
| `content-english` | Nội dung bài học, IPA, prompt cho Claude | `learn-app/src/data/`, `learn-app/docs/prompts/` |
| `fe-developer` | Code learn-app (HTML/CSS/JS), UI nhỏ trong Shadowly | `learn-app/src/`, `src/components/` khi được giao |
| `be-developer` | API Next.js (Claude, chấm phát âm, TTS), deploy | `src/app/api/`, `src/lib/server/` |
| `qa-tester` | Kiểm thử, báo lỗi | `learn-app/tests/`, `learn-app/docs/qa/` |

Thứ tự mặc định: PM → BA → (Design ∥ Content) → BE → FE → QA. Subagent không gọi được subagent khác: phiên chính gọi lần lượt theo kế hoạch của PM.
Style đã chọn: **Option B · Cute học đường** (token trong `ui-designer.md`).
Cài/cập nhật agent: `mkdir -p .claude/agents && cp learn-app/agents/*.md .claude/agents/` (chạy ở gốc repo).
