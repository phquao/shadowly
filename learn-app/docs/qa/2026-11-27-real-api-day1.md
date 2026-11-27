# QA · /learn Day 1 với backend thật — 27/11/2026

Người kiểm: qa-tester · Script: `learn-app/tests/real_api_flow.py` · Ảnh: `learn-app/docs/qa/screenshots/2026-11-27/`

## Môi trường
- Shadowly dev server Next.js 16.4.3 đã chạy sẵn tại `http://localhost:3000` (không khởi động lại). `public/learn/index.html` build 22:31.
- Đăng nhập bằng username/password trong `.env.local` (script đọc, không in ra).
- Chrome 1440×900 headless qua Playwright (cài trong venv tạm, máy chưa có Playwright), `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>` (WAV 16 kHz mono tạo bằng `say "a UI UX designer"` + `afconvert`).
- `.env.local` (chỉ kiểm tên biến/độ dài, không đọc giá trị key):
  - `OPENAI_API_KEY` có, `OPENAI_BASE_URL` trỏ tới **proxy OpenAI-compatible bên thứ ba**, `OPENAI_ASSESS_MODEL` = `OPENAI_FEEDBACK_MODEL` = `chib/gemini-3.8-flash`.
  - `AZURE_SPEECH_KEY` **rỗng**, `AZURE_SPEECH_REGION` có giá trị.
  - Không có `ANTHROPIC_API_KEY` → `GET /api/learn/ai` báo provider `openai` (đúng).
- Chạy 3 lượt (run1–run3), lượt cuối là kết quả chính. Mỗi lượt: 1 tts, 1 assess, 1 enrich, 1 grade (tất cả bị proxy từ chối nên không tốn token). Thêm 2 lượt debug và 1 probe trực tiếp tới proxy (2 request + list models).
- Log server: dev server chạy ở tiến trình khác, không có file log → **không đọc được stdout server**. Nguyên nhân lỗi lấy từ body JSON trả về + probe trực tiếp.

## Kết quả theo bước (run3)

| # | Kiểm tra | Kết quả | Request · status · thời gian |
|---|---|---|---|
| 1 | `/learn` chưa đăng nhập → `/login?callbackUrl=%2Flearn` | Pass | |
| 1 | Đăng nhập → quay lại `/learn`, phát hiện backend (session có user) | Pass | GET /api/auth/session 200 · 11 ms |
| 1 | Phát hiện AI provider = openai | Pass | GET /api/learn/ai 200 · 12 ms |
| 1 | Home: tiêu đề Dashboard, Weekly Roadmap 8 dòng, W1 "Bắt đầu học" | Pass | |
| 1 | Home không lỗi console | Pass | |
| 2 | Mở Day 1 · Vocabulary, bảng 8 từ, breadcrumb, thanh 6 bước | Pass | |
| 2-TTS | Bấm nghe từ → giọng Azure | **Fail (môi trường)** | POST /api/tts **500** · 17–166 ms · "Chưa cấu hình AZURE_SPEECH_KEY và AZURE_SPEECH_REGION" |
| 2-TTS | Fallback: toast "Giọng Azure lỗi (…). Chuyển sang giọng trình duyệt." và đọc bằng giọng trình duyệt | Pass | |
| 2a | Mic trắng trước khi luyện (`rgb(255,255,255)`) | Pass | |
| 2a | Mic peach `#ffb4a2` khi đang ghi, aria-label "Dừng ghi âm", đếm giây | Pass | |
| 2a | Gửi chấm phát âm | **Fail (môi trường)** | POST /api/assess **502** · 1.6–2.0 s · "OpenAI báo lỗi (503)" |
| 2a | Lỗi chấm → toast "Không chấm được: …", hiện "Đã luyện" + "Nghe lại giọng bạn", **không hiện điểm giả**, `wordScores.v-uiux-designer.word.score = null` | Pass | |
| 2a | Mic mint sau khi ghi; ô "Đã luyện" 1/8 | Pass | |
| 2a | Sao/điểm thật, lưu điểm vào `wordScores` | **Không kiểm được** (API lỗi) | |
| 2b | Import 2 từ (affordance, wireframe) → enrich | **Fail (môi trường)** | POST /api/learn/ai `enrich` **502** · 1.8 s · "OpenAI báo lỗi (503)" |
| 2b | Fallback: toast "AI chưa điền được…", bước 2 vẫn có 2 dòng, thêm được → bảng 10 dòng, nhãn "Chưa có phiên âm", `customVocab.d01` có 2 từ `aiFilled:false` | Pass | |
| 2b | Nhãn "AI điền", IPA/nghĩa do AI điền | **Không kiểm được** (API lỗi) | |
| 3 | Qua màn → Grammar, 3 cột | Pass | |
| 3 | Gửi chấm 1 câu | **Fail (môi trường)** | POST /api/learn/ai `grade` **502** · 1.6 s · "OpenAI báo lỗi (503)" |
| 3 | Fallback sang Tự đánh giá (diff, đáp án Basic/Advanced, 3 nút verdict) | Pass (nhưng nhãn sai, xem BUG-04) | |
| 3 | Verdict AI + "Chấm bởi OpenAI" + 5 tiêu chí + lưu `state.grammar` by=ai | **Không kiểm được** (API lỗi) | |
| a11y | Icon button có `aria-label` (Vocabulary, Grammar) | Pass | |
| a11y | Vùng bấm ≥ 44px | Fail (BUG-05) | |

Console: chỉ có 4 dòng "Failed to load resource" tương ứng 500/502 ở trên; không có pageerror.

## Nguyên nhân gốc của các Fail môi trường
Probe trực tiếp tới `OPENAI_BASE_URL` bằng key trong `.env.local` (script tạm, không lưu):
- Chat completion đơn giản và có `response_format: json_schema` đều trả **503: "Model 'gemini-3.8-flash' is currently inactive (provider model inactive). Please contact admin or try another model."**
- `GET /models` của proxy trả 1 model, **không có** model đang cấu hình.

→ Không phải lỗi code. Vì `src/lib/server/assessment.ts:13` chọn OpenAI cho chấm phát âm khi có `OPENAI_API_KEY`, nên cả chấm phát âm lẫn 4 task AI đều chết theo model này. TTS chết riêng vì `AZURE_SPEECH_KEY` rỗng.

## Danh sách lỗi

| ID | Mức | Tóm tắt | Bước tái hiện | Mong đợi | Thực tế | File nghi vấn |
|---|---|---|---|---|---|---|
| ENV-01 | **Blocker** (cấu hình) | Model AI của proxy đang tắt → assess/enrich/suggest/grade/generate đều 502 | Day 1 → ghi âm 1 từ / Import / Kiểm tra câu Grammar | 200 + kết quả AI | 502 "OpenAI báo lỗi (503)" | `.env.local` (`OPENAI_ASSESS_MODEL`, `OPENAI_FEEDBACK_MODEL`, `OPENAI_BASE_URL`) — đổi sang model còn hoạt động hoặc dùng OpenAI gốc / thêm `ANTHROPIC_API_KEY`; hoặc đặt `ASSESSMENT_PROVIDER=azure` (khi đã có `AZURE_SPEECH_KEY`, xem `src/lib/server/assessment.ts:8-13`) để chấm phát âm bằng Azure |
| ENV-02 | **Blocker** (cấu hình) | `AZURE_SPEECH_KEY` rỗng → TTS 500 | Bấm nút nghe bất kỳ | Giọng Azure | 500, fallback giọng trình duyệt | `.env.local` |
| BUG-01 | **Major** | Grammar: chữ rác **"nullnullnull"** hiện dưới hàng nút Gợi ý/Kiểm tra ở mọi câu chưa mở gợi ý | Day 1 → Grammar → nhìn dưới nút "Kiểm tra" (ảnh 08, 09) | Không có chữ | Hiện "nullnullnull" | `learn-app/src/app/grammar.js:135-138` — `hintArea.replaceChildren(cond ? … : null, …)`: `replaceChildren` đổi `null` thành chuỗi "null" (khác helper `h()` vốn bỏ qua null). Cần lọc null trước khi gọi |
| BUG-02 | **Major** | Từ import có AI điền nhưng trong bảng từ vựng chỉ gắn nhãn "Bạn thêm", không có nhãn "AI điền" (vi phạm CLAUDE.md: nội dung AI tạo phải ghi nhãn) | Import từ khi AI chạy được → Thêm vào bài → xem bảng | Dòng có nhãn "AI điền" (khi `aiFilled: true`) | Chỉ "Bạn thêm"; `aiFilled` không được dùng khi render | `learn-app/src/app/vocab.js:166-167`. *Xác nhận bằng đọc code; chưa thấy trên UI thật do ENV-01* |
| BUG-03 | Minor | Import khi AI lỗi: bước 2 ghi "Chưa có AI — hãy kiểm tra và điền nghĩa" dù AI đã bật (chỉ là lỗi tạm) | Import khi /api/learn/ai trả 502 | "AI chưa điền được (lỗi) — tự điền hoặc thử lại", có nút thử lại | "Chưa có AI" | `learn-app/src/app/vocab.js:284` |
| BUG-04 | Minor | Grammar khi AI lỗi: khung Tự đánh giá ghi "AI chưa bật — so với đáp án tham khảo" dù AI đã bật; không có nút thử chấm lại bằng AI | Kiểm tra 1 câu khi grade 502 | Nhãn "AI đang lỗi — tạm tự đánh giá", có nút "Chấm lại bằng AI" | "AI chưa bật" | `learn-app/src/app/grammar.js:159` |
| BUG-05 | Minor | Vùng bấm < 44px (CLAUDE.md yêu cầu ≥ 44px) | Đo `getBoundingClientRect` các nút hiển thị | ≥ 44×44 | Vocabulary: `.icon-btn` 40×40 (nghe, mic, bookmark — 30 nút), `.icon-btn.sm` 32×32 (nghe câu ví dụ), `.pill-btn` 97×32 (Đọc câu), `.btn-sm` 36 cao (Nghe lại giọng bạn), link breadcrumb cao 40. Grammar: `.btn-sm` 36 cao (Gợi ý, Kiểm tra, Đúng/Đúng một phần/Chưa đúng, Luyện thêm), `.icon-btn.sm` 32×32 (Nghe đáp án) | `learn-app/src/styles.css:102,105` (`.icon-btn`, `.icon-btn.sm`), `.pill-btn`, `.btn-sm`. Nếu mockup đã duyệt chủ ý dùng 40px thì cần ui-designer xác nhận / thêm vùng bấm ẩn |

Ghi chú: lần chạy đầu thấy ô từ kẹt "Đang chấm…" và mic không đổi peach — đã xác định là lỗi của script test (chờ bằng `wait_for_function` + chuột hover), không phải lỗi app; đã sửa script, lượt 2 debug và run3 cho thấy UI về "Đã luyện" sau ~2 s.

## Đối chiếu quy ước (các màn đã đi qua)
- Không điểm giả: **đạt** — assess lỗi thì score = null, chỉ hiện "Đã luyện"; Grammar lỗi thì chuyển Tự đánh giá, không hiện điểm.
- Nhãn AI: nhãn "AI điền" ở bước 2 Import có trong code (`vocab.js:271`) nhưng **không có ở bảng chính** (BUG-02). "Chấm bởi …" có trong code (`grammar.js:171`) — chưa thấy trên UI thật.
- `aria-label` icon button: **đạt** (không có nút icon nào thiếu nhãn).
- Vùng bấm ≥ 44px: **chưa đạt** (BUG-05).
- Màu mic trắng → peach `#ffb4a2` → mint `#bff0d8`: **đạt**. Số thứ tự đứng thẳng: đạt (ảnh 04).

## Chưa kiểm được và lý do
- Điểm/sao phát âm thật, lưu điểm thật vào `wordScores`, nhãn "Tốt lắm!/Cần luyện" — API chấm lỗi (ENV-01).
- Import có AI điền (IPA, trọng âm, nghĩa, ví dụ, nhãn "AI điền", provider "OpenAI") — ENV-01.
- Grammar verdict AI, "Chấm bởi OpenAI", 5 tiêu chí, `state.grammar` by=ai, Luyện thêm (generate), Gợi ý từ (suggest) — ENV-01.
- Giọng Azure (`/api/tts` 200) — ENV-02.
- Chấm câu ví dụ, Export/Import JSON, SRS, responsive 768/390, bàn phím, tương phản, mất mạng/401 — ngoài phạm vi lượt này.
- Log server Next.js — không truy cập được stdout của dev server đang chạy.

## Cách chạy lại
```
python3 learn-app/tests/real_api_flow.py --wav <file.wav 16kHz mono có giọng "a UI UX designer">
```
Cần Playwright Python + Google Chrome (`CHROME=` để đổi đường dẫn). Ảnh vào `learn-app/docs/qa/screenshots/<ngày>/` (đặt `QA_DAY=` để cố định). Sau khi sửa `.env.local` phải khởi động lại dev server rồi chạy lại để kiểm các mục "Chưa kiểm được".

---

## Lần chạy lại sau khi sửa `.env.local` (27/11, 22:43)

Cấu hình: `OPENAI_*_MODEL=gem/gemini-3.8-flash` qua proxy, `AZURE_SPEECH_KEY` vẫn trống. Kết quả **33/37 PASS**.

| Request | Status | Thời gian |
|---|---|---|
| POST /api/assess | 200 | 13,6 s |
| POST /api/learn/ai `enrich` | 200 | 8,4 s |
| POST /api/learn/ai `grade` | 200 | 4,7 s |
| POST /api/tts | 500 (thiếu Azure key, app tự chuyển giọng trình duyệt) | 0,15 s |

- ENV-01: **đã xử lý.** Đã kiểm: điểm/sao thật, `wordScores`, Import có IPA + "AI điền" ở bước 2, Grammar hiện verdict + "Chấm bởi OpenAI" + 5 tiêu chí + diff câu sửa, `state.grammar` lưu `by=ai`.
- ENV-02: **vẫn còn.** TTS 500 vì chưa có `AZURE_SPEECH_KEY`.
- BUG-02: **xác nhận trên giao diện.** 2 từ import (`aiFilled: true`) chỉ có nhãn "Bạn thêm" trong bảng.
- BUG-05: **vẫn còn.** Có vùng bấm 32–40px trên cả Vocabulary và Grammar.

### Lỗi mới
- **NEW-01 (Major, nội dung/prompt):** `enrich` sinh câu ví dụ gán thành tích cho người học với tên dự án thật, ví dụ "I improved button affordance in the House Now project…" và "I created a wireframe for the FPT VMSmart dashboard…". Điều này trái quy ước "không tự thêm thành tích chưa được xác nhận". Cần siết prompt trong `src/lib/server/learn-ai/` (không khẳng định kết quả, hoặc dùng `[project]`).
- **NEW-02 (Minor, hiệu năng):** chấm phát âm mất khoảng 13,6 s với model Gemini qua proxy. UI hiện "Đang chấm…" suốt thời gian đó. Cân nhắc dùng Azure cho chấm phát âm.

## Kiểm lại sau khi sửa BUG-01, BUG-02, NEW-01 (27/11, 22:49) — 34/37 PASS

- BUG-01: **đã sửa.** Màn Grammar không còn chữ "null" (ảnh 08). Đã sửa thêm chỗ cùng lỗi ở bước 2 của Import (`vocab.js`).
- BUG-02: **đã sửa.** Hai từ import hiện nhãn "Bạn thêm" + "AI điền".
- NEW-01: **đã sửa.** Câu ví dụ trả về là câu chung, không còn tên dự án hay thành tích, ví dụ "This button needs a better affordance so users know they can click it." Server không gửi tên dự án cho model nữa, và có bước hậu kiểm thay tên thật bằng `[project]`, số liệu bằng `[number]`.
- Còn FAIL: TTS (ENV-02, thiếu Azure key), BUG-05 (vùng bấm < 44px) ở cả Vocabulary và Grammar.
- Chưa kiểm lại: BUG-03, BUG-04 (cần AI lỗi mới tái hiện được).

### Phát hiện thêm
- **NEW-03 (Minor):** nhãn ô chọn ở `vocab.js:236` ghi "gắn với dự án của tôi (Attendance, Dashboard, House Now…)". Server giờ chỉ dùng lĩnh vực nên nhãn này không còn đúng.
- **NEW-04 (Minor, nội dung):** `stress` do AI trả về chưa theo quy ước (`an · uh-FOR-duhns`), IPA dùng ký hiệu Anh-Anh `ɔː` thay vì giọng Mỹ. Cần siết prompt `enrich`.
- **NEW-05 (Minor, UI):** toast hiện giữa màn hình, che nội dung Grammar (ảnh 08).
- Chấm phát âm mất 13–20 s (NEW-02).

## Kiểm lại sau khi sửa NEW-03, NEW-04 (27/11) — 34/37 PASS
- NEW-03: **đã sửa.** Nhãn ô chọn đổi thành "Câu ví dụ gắn với lĩnh vực của tôi (chấm công, SaaS, bất động sản…)", khớp `profile.industries`.
- NEW-04: **đã sửa** (`src/lib/server/learn-ai/schema.ts`, mô tả trường `ipa`/`stress`). Lần gọi thật trả `af-FOR-dance`, `WIRE-frame`, `/ən əˈfɔːrdəns/`, `/ə ˈwaɪərfreɪm/`: đúng quy ước dữ liệu có sẵn. Ghi chú: IPA cũ (`ɔːr`) vốn đã là giọng Mỹ giống dữ liệu gốc; lỗi thật là dấu chấm tách âm tiết và trọng âm viết kiểu phiên âm.
- FAIL còn lại không đổi: TTS (ENV-02), BUG-05 (2 màn).

## Kiểm lại sau khi xử lý BUG-05, NEW-05 (27/11) — 36/37 PASS
- BUG-05: **đã sửa** (`styles.css`, sau `.icon-btn.sm`). `.icon-btn`, `.pill-btn`, `.btn-sm`, link breadcrumb có lớp `::after` trong suốt mở vùng bấm lên ≥ 44×44px. Kích thước hiển thị giữ nguyên theo mockup (ảnh 04 không đổi). Kiểm tra a11y trong `real_api_flow.py` giờ đo vùng bấm = max(khung nút, lớp `::after`).
- NEW-05: **không phải lỗi.** `.toasts` là `position: fixed; bottom: 24px`, nằm sát đáy khung nhìn. Ảnh 08 là ảnh chụp toàn trang (`full_page`) nên toast trông như ở giữa màn.
- Còn FAIL duy nhất: TTS (ENV-02, thiếu `AZURE_SPEECH_KEY`).
