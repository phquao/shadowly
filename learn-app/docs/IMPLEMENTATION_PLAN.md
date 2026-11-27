# Implementation Plan

## 1. Quyết định kiến trúc

| Quyết định | Lựa chọn | Lý do |
|---|---|---|
| Stack | Static HTML/CSS/JS, không framework, build gộp 1 file | Publish được thành link, mở offline, không cần server; dễ sửa nội dung |
| Nội dung | File JS dữ liệu tách riêng (`src/data`) | Tách content khỏi UI theo PRD; validate được bằng script |
| Lưu trữ | localStorage + schemaVersion + export/import | MVP không backend |
| Speaking trong app | speechSynthesis, MediaRecorder, Web Speech STT, transcript thủ công | Miễn phí, không cần key |
| Chấm phát âm / AI | Deep link sang **Shadowly** (`/?passage=…&accent=en-US`) | Tái dùng app sẵn có (Azure TTS karaoke, chấm phát âm, nhận xét AI); key nằm ở backend Shadowly |

**Thay đổi cần ở Shadowly:** `home-screen.tsx` đọc query `passage` để điền sẵn đoạn văn (≈10 dòng). Không đụng API/auth.

## 2. Information Architecture

| Route (hash) | Màn hình | Phase |
|---|---|---|
| `#/` | Dashboard: lời chào, tiến độ x/48, streak, cụm từ đã học, phút nói, Continue Learning, roadmap tuần, Today review | 1 |
| `#/roadmap` | 8 tuần × 6 buổi, trạng thái, mở bài bất kỳ | 1 |
| `#/lesson/:id` | Lesson player 6 bước (tabs, không khoá thứ tự) | 1 |
| `#/vocab` | Thư viện cụm từ, lọc tuần/bookmark, flashcard, ôn SRS | 1 |
| `#/grammar` | Tất cả pattern + bài tập | 1 |
| `#/speaking` | Speaking Lab: shadowing tự do, thu âm, phát lại, STT, mở Shadowly | 1–2 |
| `#/questions` | Interview Question Bank: lọc nhóm, Basic/Advanced, follow-up, luyện | 1 |
| `#/portfolio` | Profile (sửa được) + Project library + luyện case study | 2 |
| `#/mock` | Mock interview: chọn bộ câu, interviewer hỏi tuần tự + follow-up, tổng kết | 2 |
| `#/mistakes` | Sổ lỗi: thêm/sửa, pattern tái sử dụng, ôn theo SRS | 2 |
| `#/progress` | Thống kê thật, placement/check-in, export/import, reset | 1 |
| `#/settings` | Theme, hiện VI mặc định, tốc độ, giọng TTS, URL Shadowly | 1 |

## 3. Data Schema

### Content (tĩnh, `src/data`)

```ts
Lesson {
  id: "d01"; day: 1; week: 1; type: "lesson" | "review";
  title: { en; vi }; objective: { en; vi }; output: { en; vi };
  vocab: Phrase[]; grammar: Pattern[]; shadowing: Line[];
  building: Exercise[]; translation: Translation[]; speaking: SpeakingTask;
  interview?: InterviewStep[]          // chỉ buổi review
}
Phrase { id; en; ipa; stress; vi; ex: { en; vi } }
Pattern { id; pattern; explainVi; examples: {en; vi}[]; mistakes: { wrong; right; whyVi }[] }
Line { en; vi }
Exercise =
  | { id; kind: "order"; tokens: string[]; answer: string; vi }
  | { id; kind: "fill"; text: string /* có ___ */; answers: string[]; options?: string[]; vi }
  | { id; kind: "fix"; wrong: string; answer: string; explainVi }
  | { id; kind: "complete"; start: string; hintVi; sample: string }   // câu mở: tự đánh giá, không so khớp
Translation { id; vi; basic; advanced; keys: string[] }
SpeakingTask {
  question: { en; vi }; variants: string[]; points: { en; vi }[];
  structure: string[]; phrases: string[]; seconds: [min, max];
  sampleBasic; sampleAdvanced; followUps: { en; vi }[]; projects?: string[]
}
Question { id; cat; en; vi; variants; purposeVi; phrases; structure; basic; advanced; projects; followUps; lessons }
Profile, Project — xem src/data/profile.js
```

### User state (localStorage `efpd:state`)

```ts
{
  schemaVersion: 1,
  createdAt, lastActiveDate,
  streak: { current, best, lastDate },
  lessons: { [id]: { status: "todo"|"doing"|"done", steps: { vocab, grammar, shadow, build, speak, review: boolean }, startedAt, completedAt } },
  answers: { [exerciseId]: { text, correct?: boolean, at } },
  bookmarks: string[],                         // phrase/question ids
  srs: { [itemId]: { kind: "phrase"|"pattern"|"mistake", step: 0..5, due: "YYYY-MM-DD", last, reps, lapses } },
  mistakes: { id, original, corrected, explainVi, pattern, source, createdAt }[],
  speaking: { id, at, ref, mode: "guided"|"independent"|"interview"|"shadow", seconds, transcript?, checklist: string[] }[],
  questionsPracticed: { [qid]: number },
  checkins: { id, week, at, method: "self", notes, ratings: { fluency, structure, vocab, confidence } }[],
  profile: Profile (bản user sửa), settings: { theme, showVi, rate, voiceURI, shadowlyUrl }
}
```

**SRS:** bậc 0→5 = 1, 3, 7, 14, 30, 60 ngày. Again → về bậc 0 (ôn lại hôm nay) + lapses++; Hard → giữ bậc; Good → +1; Easy → +2. Hàng đợi ưu tiên lapses cao. Bỏ lỡ ngày không phạt: item quá hạn chỉ dồn lại, không reset.

**Streak:** ngày có ít nhất 1 hoạt động (hoàn thành step, ôn SRS, ghi speaking).

## 4. Component Structure (`src/app`)

- `store.js` — load/save/migrate, export/import, selectors.
- `router.js` — hash router.
- `srs.js`, `speech.js` (TTS, recorder, STT), `text.js` (chuẩn hoá & so khớp câu, diff).
- `ui.js` — helpers: `h()`, `toggleVi`, `speakBtn`, `revealBox`, `toast`, `emptyState`.
- `screens/` — dashboard, roadmap, lesson (+ step renderers), vocab, grammar, speaking, questions, portfolio, mock, mistakes, progress, settings.

## 5. Implementation Checklist

**Bước 1 (lần này)**
- [x] PRD.md, LEARNING_ROADMAP.md, CLAUDE.md, plan
- [x] Nội dung Tuần 1–2 (12 buổi) + câu hỏi liên quan trong Question Bank
- [x] Store, router, SRS, speech
- [x] Dashboard, Roadmap, Lesson player 6 bước, Vocab, Grammar, Question Bank, Speaking Lab, Mistakes, Progress (export/import), Settings, Portfolio (profile/project), Mock interview cơ bản
- [x] Deep link Shadowly + patch `home-screen.tsx`
- [x] Script validate nội dung; test trên trình duyệt (desktop, mobile, dark)
- [x] Publish link (source: chờ quyền ~/Claude) + ghi source về máy

**Bước 2 (sau khi duyệt)** — Nội dung Tuần 3–8, đủ 100 câu Question Bank.
**Bước 3** — Lưu bản ghi vào IndexedDB, gửi kết quả chấm từ Shadowly về (cần API chung), AI interviewer với follow-up động, import Job Description (cần backend).
