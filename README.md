# ことば帳 · Kotoba Studio

Công cụ biến video bài học tiếng Nhật (qua Google NotebookLM) thành bộ Quiz tương tác:
- **Mặt 1:** Từ vựng tiếng Nhật (bật/tắt Furigana) + Câu dịch tiếng Việt của câu mẫu.
- **Mặt 2:** Câu mẫu tiếng Nhật đầy đủ + Nghĩa từ vựng + Đọc phát âm tiếng Nhật (`ja-JP`).

## Chạy ứng dụng

```powershell
npm run dev
```

Mở trình duyệt vào `http://localhost:5173`.

- **Backend API:** `http://localhost:3001` (`server/`)
- **Frontend Web:** `http://localhost:5173` (`web/`)
- **Dữ liệu bài học & tiến độ:** lưu cục bộ tại `data/decks/`

## Tính năng chính
1. **Nhập từ NotebookLM có sẵn** hoặc **dán link YouTube mới** (tự nạp vào NotebookLM và trích xuất).
2. **Duyệt & sửa nhanh thẻ** trước và sau khi lưu.
3. **2 chế độ học Quiz:** Lật thẻ Flashcard (`Space`, `1`, `2`, `R`, `F`) và Tự gõ câu tiếng Nhật kiểm tra độ khớp.
4. **Xuất CSV** tương thích Anki / Quizlet.
5. **Đồng bộ đăng nhập Brave (1-click)** ở góc trái dưới nếu cookie Google hết hạn.
