# English for Product Designers (learn-app)

Website tự học English Speaking cho UI/UX & Product Designer, chạy bên trong Shadowly tại **`/learn`**.

## Chạy
Ở thư mục gốc Shadowly: `npm run dev` → mở http://localhost:3000/learn (cần đăng nhập).
`npm run dev` build app học 1 lần lúc khởi động; nếu sửa file trong `learn-app/src` khi đang chạy, chạy thêm `npm run build:learn` rồi tải lại trang.

## Trong Shadowly có thêm
- Giọng đọc Azure Neural (chọn giọng/accent ở Settings) thay cho giọng trình duyệt.
- Ghi âm ở bước Shadowing / "Luyện đọc đáp án mẫu" → chấm phát âm ngay: điểm tổng, chính xác, trôi chảy, đầy đủ, ngữ điệu, từ cần luyện lại.
- Thống kê phát âm thật ở My Progress.

## Phát triển
- Nội dung: `src/data/*.js` · Logic & màn hình: `src/app/*.js` · Style: `src/styles.css`
- `node scripts/validate-content.mjs` — kiểm tra nội dung
- `node scripts/build.mjs --out ../public/learn/index.html` — build (đã có sẵn trong `npm run build:learn`)
- Test (Playwright, Python): `tests/smoke.py` (bản độc lập), `tests/mock_server.py` + `tests/backend_test.py` (giả lập API Shadowly)
- Quy ước: `CLAUDE.md` · Đặc tả: `PRD.md` · Lộ trình: `LEARNING_ROADMAP.md` · Kế hoạch & schema: `docs/IMPLEMENTATION_PLAN.md`

## Kiểm thử

```bash
cd learn-app
node scripts/build.mjs && node scripts/validate-content.mjs
python3 tests/mock_server.py &        # giả lập API Shadowly (thêm --no-ai để thử khi chưa có AI)
python3 tests/optionb_test.py         # Home, bảng Từ vựng, Import/Gợi ý, Ngữ pháp 3 cột, mobile/tablet
python3 tests/smoke.py                # các màn còn lại, export/import dữ liệu
```
