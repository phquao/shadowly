# Shadowly – Luyện shadowing tiếng Anh

Dán một đoạn văn tiếng Anh, chọn accent (Mỹ, Anh, Úc, Canada), app tách thành từng câu, sinh audio có phụ đề karaoke, chấm điểm phát âm sau mỗi lần ghi âm và tổng kết cả bài kèm nhận xét của Claude.

## Chạy thử

```bash
cp .env.example .env.local   # điền AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, ANTHROPIC_API_KEY
npm install
npm run dev
```

Mở http://localhost:3000 bằng Chrome, Edge hoặc Safari. Ghi âm cần quyền micro: trên `localhost` thì được sẵn, khi deploy phải chạy HTTPS.

### Đăng nhập

App bắt buộc đăng nhập (Auth.js, session lưu trong cookie, không cần database). Chưa đăng nhập thì trang chuyển về `/login` và các API trả 401. Trang login chỉ hiện những cách đăng nhập đã khai env, và cần `AUTH_SECRET` (tạo bằng `npx auth secret`).

**Username + password:** tạm thời là một tài khoản cố định, khai `AUTH_USERNAME` và `AUTH_PASSWORD` trong `.env.local`.

**Google:**

1. Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** → loại **Web application**.
2. Authorized redirect URI: `http://localhost:3000/api/auth/callback/google` (khi deploy thêm `https://<domain>/api/auth/callback/google`).
3. Điền `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` vào `.env.local`.

Google không nhận địa chỉ IP nội bộ làm redirect URI, nên khi mở app từ điện thoại qua `192.168.x.x` sẽ không đăng nhập được. Muốn thử trên điện thoại thì dùng một tunnel HTTPS (vd. ngrok) và thêm URL đó vào Google Console.

## Web học English for Product Designers (`/learn`)

Lộ trình 8 tuần tự học English Speaking cho UI/UX & Product Designer, chạy chung app với Shadowly tại **http://localhost:3000/learn** (nút "Lộ trình học" ở trang chủ).

- Source: `learn-app/` (HTML/CSS/JS thuần, nội dung trong `learn-app/src/data`). Quy ước: `learn-app/CLAUDE.md`.
- `npm run build:learn` gộp thành `public/learn/index.html` (file build, đã gitignore). `npm run dev` và `npm run build` tự chạy bước này.
- Trong `/learn`: giọng đọc dùng `/api/tts` (Azure), ghi âm ở bước Shadowing được chấm bằng `/api/assess`. Tiến độ học lưu trong localStorage của trình duyệt (Export/Import ở My Progress).

## Deploy lên Vercel

1. `npx vercel` trong thư mục này → đăng nhập Vercel trên trình duyệt → chọn tạo project mới (Framework: Next.js).
2. Vercel → Project → Settings → Environment Variables: thêm các biến trong `.env.local` (AZURE_SPEECH_KEY, AZURE_SPEECH_REGION, OPENAI_API_KEY, …, AUTH_SECRET, AUTH_USERNAME/AUTH_PASSWORD và/hoặc AUTH_GOOGLE_ID/AUTH_GOOGLE_SECRET). `.vercelignore` đã chặn upload `.env.local`.
3. Nếu dùng Google login: Google Cloud Console → OAuth client → thêm redirect URI `https://<domain>.vercel.app/api/auth/callback/google`.
4. `npx vercel --prod` để deploy bản chính thức. Mở `https://<domain>.vercel.app/learn`.

## AI sử dụng

| Việc | Dịch vụ | File |
|---|---|---|
| Sinh audio + thời điểm từng từ (karaoke) | Azure AI Speech, Neural TTS (gói F0 miễn phí) | `src/lib/server/azure-speech.ts` → `synthesizeSpeech` |
| Chấm phát âm từng câu | OpenAI `gpt-audio-1.5` nghe bản ghi âm và chấm qua function calling (mặc định), hoặc Azure Pronunciation Assessment | `src/lib/server/assessment.ts`, `openai-assessment.ts` |
| Nhận xét tổng kết | OpenAI (mặc định), Claude, hoặc gợi ý tự sinh từ điểm số khi chưa có key / AI lỗi | `src/lib/server/feedback/` |

Chọn provider bằng `ASSESSMENT_PROVIDER` và `FEEDBACK_PROVIDER` trong `.env.local` (xem `.env.example`).
Khi chấm bằng OpenAI: model cho điểm Chính xác, Trôi chảy, Ngữ điệu và từng từ/âm (IPA); app tự tính Đầy đủ (số từ không bị bỏ sót) và Điểm tổng (40% chính xác + 20% mỗi tiêu chí còn lại) để điểm ổn định hơn. Điểm do model "nghe" nên có thể dao động nhẹ giữa các lần.

Trình duyệt tự chuyển bản ghi âm sang WAV 16 kHz mono (`src/lib/audio/wav.ts`) trước khi gửi lên, nên server không cần cài thêm GStreamer.

### Tải file audio của bạn (miễn phí, chạy trên trình duyệt)

Chọn "File của tôi" ở màn nhập để luyện theo audio riêng thay vì giọng Azure. App tự cắt file thành từng câu tại `/upload`:

- **Có dán văn bản:** cắt theo khoảng lặng, dùng độ dài chữ của từng câu để chọn điểm cắt (`src/lib/split/silence.ts`). Chạy tức thì.
- **Không có văn bản / bấm "Cắt chính xác hơn bằng AI":** chạy Whisper (`whisper-base.en`, ~80 MB, tải một lần) ngay trên trình duyệt bằng transformers.js trong Web Worker (`src/workers/whisper.worker.ts`), lấy mốc thời gian từng từ rồi ghép với văn bản (`src/lib/split/whisper-align.ts`).
- **File video (MP4, MOV, WebM):** trình duyệt tự tách track âm thanh thành WAV mono 22 kHz (`src/lib/audio/extract.ts`), phần hình bị bỏ đi. Video tối đa 200 MB.
- Sau khi cắt, user kiểm tra và chỉnh mốc ±0,1 giây hoặc gộp câu. File audio được lưu trong IndexedDB (`src/lib/storage/audio-store.ts`), không gửi lên server. Chấm điểm vẫn dùng Azure.

## Cấu trúc

```
src/
  app/                 # các trang (/, /upload, /practice, /summary, /history) và API route (/api/tts, /api/assess, /api/feedback)
  components/
    ui/                # component dùng chung: Button, IconButton, Chip, Card, ScoreRing, CriteriaBar, SegmentedProgress…
    home/ upload/ practice/ summary/ history/   # component theo từng màn hình
  hooks/               # useTts, useSentenceAudio, useAudioPlayer, useRecorder
  workers/             # Whisper chạy trong Web Worker
  lib/
    config/            # accent & giọng đọc, ngưỡng điểm, đoạn văn mẫu
    scoring/           # tô màu từ, tổng hợp điểm cả bài
    split/             # cắt audio thành câu: khoảng lặng, ghép Whisper, chỉnh mốc
    repositories/      # nơi lưu bài luyện (hiện là localStorage)
  store/               # zustand store của phiên luyện
```

## Mở rộng sau MVP

- **Đăng nhập + database**: viết implementation mới cho interface `PracticeRepository` trong `src/lib/repositories/practice-repository.ts` (ví dụ gọi Supabase) rồi đổi `practiceRepository`. UI và store không phải sửa.
- **Thêm accent**: thêm một mục vào `ACCENTS` trong `src/lib/config/accents.ts`.
- **IPA / chấm ngữ điệu cho accent khác en-US**: hiện chỉ bật cho en-US để an toàn. Nếu Azure hỗ trợ thêm locale nào, bật cờ `assessment.ipa` / `assessment.prosody` của accent đó.
- **Đổi ngưỡng điểm**: `src/lib/config/practice.ts` (`RETRY_THRESHOLD`, `WEAK_SCORE_THRESHOLD`…).
